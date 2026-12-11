import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { required } from "./env";

let client: S3Client | undefined;
function storage() {
  const endpoint = process.env.S3_ENDPOINT;
  return client ??= new S3Client({
    region: required("AWS_REGION"),
    ...(endpoint ? {
      endpoint,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    } : {}),
  });
}

export function putPhoto(key: string, body: Buffer) {
  return storage().send(new PutObjectCommand({
    Bucket: required("S3_BUCKET"), Key: key, Body: body, ContentType: "image/jpeg",
  }), { abortSignal: AbortSignal.timeout(15000) });
}

export function getPhoto(key: string) {
  return storage().send(new GetObjectCommand({ Bucket: required("S3_BUCKET"), Key: key }),
    { abortSignal: AbortSignal.timeout(10000) });
}

export function deletePhoto(key: string) {
  return storage().send(new DeleteObjectCommand({ Bucket: required("S3_BUCKET"), Key: key }),
    { abortSignal: AbortSignal.timeout(10000) });
}
