// ===== IMPORTS =====
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";

import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";

// ===== AWS CLIENTS INITIALIZATION (Lines 5-6) - CRITICAL FIX =====
const s3 = new S3Client({ region: process.env.AWS_REGION || "ap-south-1" });
const bedrock = new BedrockRuntimeClient({ region: process.env.AWS_REGION || "ap-south-1" });

// ===== CONFIGURATION =====
const AWS_REGION = process.env.AWS_REGION ?? "ap-south-1";
// Default vision model: Nova Pro on Amazon Bedrock (US marketplace ID)
const VISION_MODEL_ID =
  process.env.VISAI_VISION_MODEL_ID || process.env.VISION_MODEL_ID ?? process.env.BEDROCK_VISION_MODEL_ID ?? "us.amazon.nova-pro-v1:0";

// S3: bucket name only (e.g. visaipro1), no slashes. Object keys use path inspections/ (e.g. inspections/xyz.jpg)
const VISAI_IMAGES_BUCKET_RAW = process.env.VISAI_IMAGES_BUCKET ?? process.env.VISAI_BUCKET ?? "";

// ===== INSPECTION INTERFACES =====
/** Defect item from vision inspection schema (manufacturing inspector). */
export interface VisionDefect {
  type: "crack" | "dent" | "leak" | "corrosion";
  severity: "low" | "medium" | "high";
  location: string;
}

/** Vision inspection result (prompt schema). */
export interface VisionInspectionResult {
  passFail: "PASS" | "FAIL";
  defects: VisionDefect[];
  reportText: string;
}

/** Text-only / fallback shape (defects as string[]). */
export interface TextInspectionResult {
  status: string;
  defects?: string[];
  summary?: string;
}

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

function jsonResponse(statusCode: number, body: object): APIGatewayProxyResult {
  let bodyStr: string;
  try {
    bodyStr = JSON.stringify(body);
  } catch {
    bodyStr = JSON.stringify({ success: false, error: "Response serialization failed" });
  }
  return { statusCode, headers: corsHeaders, body: bodyStr };
}

// ===== LAMBDA HANDLER =====
async function inspectHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    console.log("\n--- STEP 1: Parsing Request Body ---");

    let body: { componentId?: string; imageS3Key?: string; imageName?: string };
    try {
      const raw = event.body;
      if (raw == null || raw === "") {
        return jsonResponse(400, { success: false, error: "Missing request body" });
      }
      body = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      return jsonResponse(400, { success: false, error: "Invalid JSON body" });
    }

    const { componentId, imageS3Key, imageName } = body ?? {};

    // Log what visai-inspect received (Component ID and image file name)
    console.log(`Component ID: ${componentId ?? "(not provided)"}`);
    console.log(`Image file name: ${imageName ?? imageS3Key?.split("/").pop() ?? "(from key)"}`);
    console.log(`Image S3 key: ${imageS3Key ?? "(missing)"}`);

    if (!imageS3Key || typeof imageS3Key !== "string") {
      return jsonResponse(400, { success: false, error: "Missing imageS3Key" });
    }

    if (!VISAI_IMAGES_BUCKET_RAW) {
      console.error("VISAI_IMAGES_BUCKET is not set");
      return jsonResponse(500, {
        success: false,
        error: "Server misconfiguration",
        message: "VISAI_IMAGES_BUCKET is not set on the Lambda",
      });
    }

    // S3 bucket name must not contain "/". If env is "visaipro1/inspections/", use bucket=visaipro1 and key prefix=inspections/
    const s3Bucket = VISAI_IMAGES_BUCKET_RAW.includes("/")
      ? VISAI_IMAGES_BUCKET_RAW.split("/")[0]!
      : VISAI_IMAGES_BUCKET_RAW;
    const s3KeyPrefix = VISAI_IMAGES_BUCKET_RAW.includes("/")
      ? VISAI_IMAGES_BUCKET_RAW.slice(VISAI_IMAGES_BUCKET_RAW.indexOf("/") + 1)
      : "";
    const s3Key = s3KeyPrefix && !imageS3Key.startsWith(s3KeyPrefix)
      ? s3KeyPrefix.replace(/\/+$/, "") + "/" + imageS3Key.replace(/^\/+/, "")
      : imageS3Key;

    console.log(`\n--- STEP 2: Reading Image from S3 ---`);
    console.log(`S3 Bucket: ${s3Bucket}`);
    console.log(`S3 Object Key: ${s3Key}`);

    // ===== STEP 2: Get image from S3 =====
    const getObjectResponse = await s3.send(
      new GetObjectCommand({
        Bucket: s3Bucket,
        Key: s3Key,
      })
    );

    const s3Body = getObjectResponse.Body;
    if (!s3Body) {
      console.error("S3 GetObject returned no body");
      return jsonResponse(500, {
        success: false,
        error: "S3 error",
        message: "Image object is empty or inaccessible",
      });
    }
    const imageBytes = await s3Body.transformToByteArray();

    console.log(`\n--- STEP 3: Extracting Image File Extension ---`);
    const fileExtension = imageS3Key
      .split(".")
      .pop()
      ?.toLowerCase() || "jpg";

    // Image format for Nova Invoke API (jpeg | png | gif | webp)
    const formatMap: Record<string, string> = {
      jpg: "jpeg",
      jpeg: "jpeg",
      png: "png",
      gif: "gif",
      webp: "webp",
    };
    const imageFormat = formatMap[fileExtension] ?? "jpeg";
    console.log(`File extension: ${fileExtension}`);
    console.log(`Image format: ${imageFormat}`);

    // ===== STEP 4: Define Inspection Prompt =====
    console.log(`\n--- STEP 4: Defining Inspection Prompt ---`);
    const componentLabel = componentId && componentId !== "*" ? componentId : "component";
    const imageLabel = imageName || imageS3Key.split("/").pop() || "image";

    const inspectionPrompt = `
Analyze this engineering component image for defects.
Component ID: ${componentLabel}. Image file: ${imageLabel}.

Identify and report:
1. Cracks - linear fractures in material
2. Dents - depressions or indentations
3. Leaks - signs of fluid seepage or corrosion holes
4. Corrosion - rust, oxidation, or chemical degradation

Respond ONLY with valid JSON in this exact format:
{
  "passFail": "PASS" or "FAIL",
  "defects": [
    {
      "type": "crack"|"dent"|"leak"|"corrosion",
      "severity": "low"|"medium"|"high",
      "location": "description of location",
      "description": "detailed description"
    }
  ],
  "reportText": "professional 2-3 sentence summary"
}

If no defects found, return empty defects array with passFail: "PASS".
`;

    // ===== STEP 5: Call Bedrock with InvokeModel API (Nova Pro) =====
    const inferenceProfileArn = (
      process.env.BEDROCK_INFERENCE_PROFILE_ARN ??
      process.env.INFERENCE_PROFILE_ARN ??
      ""
    ).trim();
    const modelId = inferenceProfileArn || VISION_MODEL_ID;
    console.log(`\n--- STEP 5: Calling Bedrock InvokeModel ---`);
    console.log(`Model: ${modelId}`);
    console.log(`Image format: ${imageFormat}`);

    // Nova Invoke API: image bytes must be base64-encoded string
    const imageBase64 = Buffer.from(imageBytes).toString("base64");
    const payload = {
      messages: [
        {
          role: "user",
          content: [
            {
              image: {
                format: imageFormat,
                source: { bytes: imageBase64 },
              },
            },
            { text: inspectionPrompt },
          ],
        },
      ],
      inferenceConfig: {
        maxTokens: 1024,
        temperature: 0.2,
      },
    };

    const bedrockResponse = await bedrock.send(
      new InvokeModelCommand({
        modelId,
        contentType: "application/json",
        accept: "application/json",
        body: JSON.stringify(payload),
      })
    );

    console.log(`\n--- STEP 6: Processing Bedrock Response ---`);

    let inspectionReport: VisionInspectionResult | null = null;
    let responseText = "";

    const responseStr = Buffer.from(bedrockResponse.body).toString("utf-8");
    const responseJson = JSON.parse(responseStr) as {
      output?: { message?: { content?: Array<{ text?: string }> } };
    };
    const content = responseJson.output?.message?.content;
    if (Array.isArray(content) && content.length > 0) {
      const firstContent = content[0];
      if (firstContent?.text) {
        responseText = firstContent.text;
      }
    }
    if (responseText) {
      console.log(`Bedrock response text: ${responseText}`);
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch && jsonMatch[0]) {
        try {
          inspectionReport = JSON.parse(jsonMatch[0]) as VisionInspectionResult;
        } catch {
          console.warn("Failed to parse Bedrock JSON response");
        }
      }
    }

    // Fallback if parsing failed
    if (!inspectionReport) {
      inspectionReport = {
        passFail: "FAIL",
        defects: [],
        reportText: "Unable to parse inspection result from Bedrock",
      };
    }

    console.log(`\n--- STEP 7: Returning Inspection Report ---`);
    console.log(`Pass/Fail: ${inspectionReport?.passFail ?? "FAIL"}`);
    console.log(`Defects found: ${Array.isArray(inspectionReport?.defects) ? inspectionReport.defects.length : 0}`);

    return jsonResponse(200, {
      success: true,
      componentId: componentId ?? "*",
      imageName: imageName ?? imageS3Key.split("/").pop() ?? undefined,
      inspection: inspectionReport,
      metadata: {
        model: modelId,
        timestamp: new Date().toISOString(),
        processingRegion: AWS_REGION,
      },
    });
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    const msg = err.message || "Unknown error";
    console.error("ERROR in visai-inspect Lambda:", msg);
    console.error("Stack:", err.stack);

    const needsInferenceProfile =
      /on-demand throughput isn't supported/i.test(msg) && /inference profile/i.test(msg);

    const payload: Record<string, unknown> = {
      success: false,
      error: "Inspection failed",
      message: msg,
      timestamp: new Date().toISOString(),
      type: err.name || "Error",
    };
    if (err.stack) payload.details = err.stack.slice(0, 2000);
    if (needsInferenceProfile) {
      payload.resolution =
        "Use an inference profile: 1) AWS Console → Bedrock → Inference profiles → Create (Nova Pro). 2) Lambda → visai-inspect → Configuration → Environment variables → BEDROCK_INFERENCE_PROFILE_ARN = <profile ARN>. 3) Redeploy Lambda code. See docs/Fix-Nova-Inspection-Without-CLI.md.";
    }
    return jsonResponse(500, payload);
  }
}

// Export wrapper so unhandled rejections return JSON (avoids API Gateway "Internal Server Error")
export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    return await inspectHandler(event);
  } catch (outer: unknown) {
    const m = outer instanceof Error ? outer.message : String(outer);
    console.error("Unhandled error in handler:", m);
    return jsonResponse(500, {
      success: false,
      error: "Inspection failed",
      message: m || "Internal Server Error",
      hint: "Check CloudWatch Logs for /aws/lambda/visai-inspect. Common causes: timeout, memory, missing env (VISAI_IMAGES_BUCKET, BEDROCK_INFERENCE_PROFILE_ARN), or Bedrock/S3 permissions.",
    });
  }
};
