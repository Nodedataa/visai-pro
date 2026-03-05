import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { readFileSync } from "fs";

const client = new BedrockRuntimeClient({ region: "ap-south-1" });

const imageBytes = readFileSync("image.jpg");

const response = await client.send(
  new ConverseCommand({
    modelId: "us.anthropic.claude-haiku-4-5-20251001-v1:0",
    messages: [
      {
        role: "user",
        content: [
          {
            image: {
              format: "jpeg",
              source: { bytes: imageBytes },
            },
          },
          { text: "What is in this image?" },
        ],
      },
    ],
  })
);

console.log(response.output.message.content[0].text);
