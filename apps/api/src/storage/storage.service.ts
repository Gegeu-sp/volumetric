import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import type { PresignUploadInput } from '@volumetric/shared';
import type { AppEnv } from '../config/env';

export const STORAGE_ENV_TOKEN = Symbol('STORAGE_ENV_TOKEN');

export interface StoredImageBytes {
  bytes: Buffer;
  mimeType: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

@Injectable()
export class StorageService {
  private readonly s3Client?: S3Client;
  private readonly localRoot = resolve(process.cwd(), '.local-uploads');
  private readonly inMemoryLocalObjects = new Map<string, StoredImageBytes>();

  constructor(@Inject(STORAGE_ENV_TOKEN) private readonly env: AppEnv) {
    if (env.STORAGE_DRIVER === 's3') {
      this.s3Client = new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT || undefined,
        forcePathStyle: env.S3_FORCE_PATH_STYLE,
        credentials:
          env.S3_ACCESS_KEY && env.S3_SECRET_KEY
            ? {
                accessKeyId: env.S3_ACCESS_KEY,
                secretAccessKey: env.S3_SECRET_KEY,
              }
            : undefined,
      });
    }
  }

  async createPresignedUpload(input: PresignUploadInput): Promise<{
    uploadUrl: string;
    objectKey: string;
    method: 'PUT';
    expiresInSeconds: number;
  }> {
    const ext = MIME_TO_EXT[input.mimeType];
    if (!ext) {
      throw new BadRequestException({
        code: 'INVALID_MIME_TYPE',
        message: 'Tipo de imagem não suportado.',
      });
    }

    const objectKey = `sessions/${input.studentId}/slot-${input.slot}-${randomUUID()}${ext}`;
    const expiresInSeconds = 900;

    if (this.env.STORAGE_DRIVER === 's3' && this.s3Client) {
      const command = new PutObjectCommand({
        Bucket: this.env.S3_BUCKET,
        Key: objectKey,
        ContentType: input.mimeType,
        ContentLength: input.sizeBytes,
      });
      const uploadUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });
      return { uploadUrl, objectKey, method: 'PUT', expiresInSeconds };
    }

    const encodedKey = encodeURIComponent(objectKey);
    const uploadUrl = `${this.env.API_PUBLIC_URL}/api/v1/uploads/local/${encodedKey}`;
    return { uploadUrl, objectKey, method: 'PUT', expiresInSeconds };
  }

  async createPresignedReadUrl(objectKey: string | null | undefined): Promise<string | null> {
    if (!objectKey) return null;

    if (this.env.STORAGE_DRIVER === 's3' && this.s3Client) {
      const command = new GetObjectCommand({
        Bucket: this.env.S3_BUCKET,
        Key: objectKey,
      });
      return getSignedUrl(this.s3Client, command, { expiresIn: 900 });
    }

    return `${this.env.API_PUBLIC_URL}/api/v1/uploads/local/${encodeURIComponent(objectKey)}`;
  }

  async saveLocalObject(objectKey: string, bytes: Buffer, mimeType: string): Promise<void> {
    const safeKey = this.sanitizeObjectKey(objectKey);
    this.inMemoryLocalObjects.set(safeKey, { bytes, mimeType });
    const fullPath = resolve(this.localRoot, safeKey);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, bytes);
  }

  async getObjectBytes(objectKey: string): Promise<StoredImageBytes> {
    const safeKey = this.sanitizeObjectKey(objectKey);

    if (this.env.STORAGE_DRIVER === 's3' && this.s3Client) {
      const response = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: this.env.S3_BUCKET,
          Key: safeKey,
        }),
      );
      if (!response.Body) {
        throw new NotFoundException({
          code: 'OBJECT_NOT_FOUND',
          message: 'Imagem não encontrada no armazenamento.',
        });
      }
      const arr = await response.Body.transformToByteArray();
      return {
        bytes: Buffer.from(arr),
        mimeType: response.ContentType || EXT_TO_MIME[extname(safeKey).toLowerCase()] || 'image/png',
      };
    }

    const cached = this.inMemoryLocalObjects.get(safeKey);
    if (cached) return cached;

    try {
      const fullPath = resolve(this.localRoot, safeKey);
      const bytes = await readFile(fullPath);
      const mimeType = EXT_TO_MIME[extname(safeKey).toLowerCase()] || 'image/png';
      return { bytes, mimeType };
    } catch {
      throw new NotFoundException({
        code: 'OBJECT_NOT_FOUND',
        message: 'Imagem enviada não encontrada.',
      });
    }
  }

  private sanitizeObjectKey(objectKey: string): string {
    const normalized = objectKey.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.includes('..')) {
      throw new BadRequestException({
        code: 'INVALID_OBJECT_KEY',
        message: 'Chave de objeto inválida.',
      });
    }
    return normalized;
  }
}
