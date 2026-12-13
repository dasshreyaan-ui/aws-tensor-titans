import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";

const s3 = new S3Client({ requestChecksumCalculation: "WHEN_REQUIRED" });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };

export const handler = async (event) => {
  const body = JSON.parse(event.body || "{}");
  const type = body.contentType || "image/jpeg";
  const ext = type.includes("png") ? "png" : "jpg";
  const key = `uploads/${randomUUID()}.${ext}`;

  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: process.env.BUCKET_NAME, Key: key, ContentType: type }),
    { expiresIn: 300 }
  );
  return { statusCode: 200, headers: CORS, body: JSON.stringify({ uploadUrl, key }) };
};
