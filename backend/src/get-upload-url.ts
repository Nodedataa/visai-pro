/**
 * GET upload URL Lambda: returns presigned S3 PUT URL and key.
 * Bucket name only (no slashes); path = inspections/
 */
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";

const s3 = new S3Client({ region: process.env.AWS_REGION || "ap-south-1" });

const BUCKET = process.env.S3_BUCKET || process.env.VISAI_IMAGES_BUCKET || process.env.VISAI_BUCKET || "visaipro1"; // bucket only
const PREFIX = "inspections/"; // folder path

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

function jsonResponse(statusCode: number, body: object): APIGatewayProxyResult {
  return { statusCode, headers: corsHeaders, body: JSON.stringify(body) };
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    let body: { fileName?: string; imageName?: string; contentType?: string };
    try {
      const raw = event.body;
      if (raw == null || raw === "") {
        return jsonResponse(400, { error: "Missing request body" });
      }
      body = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      return jsonResponse(400, { error: "Invalid JSON body" });
    }

    const filename = (body.fileName || body.imageName || `upload-${Date.now()}.jpg`).replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );
    const key = `${PREFIX}${filename}`; // e.g. inspections/123.png

    const params = {
      Bucket: BUCKET, // IMPORTANT: no slash
      Key: key, // path goes here
      ContentType: body.contentType || "image/jpeg",
    };

    const command = new PutObjectCommand(params);
    const expiresIn = 300; // 5 minutes
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn });

    return jsonResponse(200, {
      uploadUrl,
      key,
      imageS3Key: key,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("get-upload-url error:", message);
    return jsonResponse(500, { error: "Failed to generate upload URL", message });
  }
};
