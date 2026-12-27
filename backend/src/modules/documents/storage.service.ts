import { resolveStoragePath } from "./storage-path.js";
/**
 * File storage backed by S3 when configured, or by local disk.
 */

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "../../utils/ApiError.js";
import { getEnv } from "../../config/env.js";
import crypto from "crypto";
import path from "path";
import fs from "fs/promises";
import { existsSync } from "fs";

const env = getEnv();

const bucketName = env.AWS_S3_BUCKET;
const s3Client = bucketName ? new S3Client({ region: env.AWS_REGION }) : null;

export const LOCAL_STORAGE_DIR = path.join(process.cwd(), "uploads", "documents");
// Storage provider enum
export enum StorageProvider {
  S3 = "s3",
  LOCAL = "local",
}

/**
 * Upload to the configured provider.
 */
export const uploadStoredFile = async (
  file: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ key: string; provider: StorageProvider }> => {
  // Generate unique key
  const fileExtension = path.extname(fileName);
  const baseName = path.basename(fileName, fileExtension);
  const timestamp = Date.now();
  const randomString = crypto.randomBytes(8).toString("hex");
  const key = `documents/${timestamp}-${randomString}-${baseName}${fileExtension}`;

  if (s3Client) {
    await s3Client.send(new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: file,
      ContentType: mimeType,
      ServerSideEncryption: env.AWS_KMS_KEY_ID ? "aws:kms" : "AES256",
      SSEKMSKeyId: env.AWS_KMS_KEY_ID || undefined,
    }));
    return { key, provider: StorageProvider.S3 };
  }

  const localPath = resolveStoragePath(LOCAL_STORAGE_DIR, key);
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, file, { flag: "wx" });

  return { key, provider: StorageProvider.LOCAL };
};

export const getPresignedDownloadUrl = async (
  key: string,
  originalFilename?: string
): Promise<string> => {
  if (!s3Client) {
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "S3 storage is unavailable");
  }
  const escapedName = originalFilename?.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  return getSignedUrl(s3Client, new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
    ResponseContentDisposition: escapedName ? `attachment; filename="${escapedName}"` : "attachment",
  }), { expiresIn: 3600 });
};

export const getObjectBuffer = async (key: string, provider?: StorageProvider): Promise<Buffer> => {
  const localPath = resolveStoragePath(LOCAL_STORAGE_DIR, key);
  if (provider === StorageProvider.LOCAL || (!provider && (existsSync(localPath) || !s3Client))) {
    try {
      return await fs.readFile(localPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    }
  }

  if (!s3Client) {
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "S3 storage is unavailable");
  }
  try {
    const response = await s3Client.send(new GetObjectCommand({ Bucket: bucketName, Key: key }));
    if (response.Body) return Buffer.from(await response.Body.transformToByteArray());
  } catch (error) {
    if (!(error instanceof Error) || error.name !== "NoSuchKey") throw error;
  }
  throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
};

export const deleteStoredFile = async (key: string, provider?: StorageProvider): Promise<void> => {
  const localPath = resolveStoragePath(LOCAL_STORAGE_DIR, key);
  if (provider === StorageProvider.LOCAL || (!provider && (existsSync(localPath) || !s3Client))) {
    await fs.rm(localPath, { force: true });
    return;
  }

  if (!s3Client) {
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "S3 storage is unavailable");
  }
  await s3Client.send(new DeleteObjectCommand({ Bucket: bucketName, Key: key }));
};

/**
 * Generate checksum for file
 */
export const generateChecksum = (buffer: Buffer): string => {
  return crypto.createHash("sha256").update(buffer).digest("hex");
};

/**
 * Generate hash for file
 */
export const generateHash = (buffer: Buffer): string => {
  return crypto.createHash("md5").update(buffer).digest("hex");
};

/**
 * Validate file type
 */
export const validateFileType = (mimeType: string): boolean => {
  const allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "application/zip",
    "application/x-zip-compressed",
  ];

  return allowedTypes.includes(mimeType);
};


/**
 * Sanitize filename
 */
export const sanitizeFilename = (filename: string): string => {
  return filename
    .replace(/[^a-zA-Z0-9.\-_]/g, "_")
    .replace(/_{2,}/g, "_")
    .substring(0, 255);
};
