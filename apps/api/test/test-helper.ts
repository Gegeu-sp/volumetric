import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import express from 'express';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/http-exception.filter';
import { DATABASE_URL_TOKEN, DatabaseService } from '../src/database/database.service';
import {
  LOCAL_OCR_CONFIG_TOKEN,
  type LocalOcrConfig,
} from '../src/local-ai/local-ocr.service';
import {
  OLLAMA_CONFIG_TOKEN,
  OllamaClient,
  type OllamaClientPort,
} from '../src/local-ai/ollama.client';
import { STORAGE_ENV_TOKEN } from '../src/storage/storage.service';
import { VISION_CONFIG_TOKEN, type VisionClient } from '../src/vision/vision.service';

export interface InjectedResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
  body: any;
}

export async function dispatchRequest(
  app: INestApplication,
  method: string,
  url: string,
  options?: {
    body?: unknown;
    headers?: Record<string, string>;
  },
): Promise<InjectedResponse> {
  const expressApp = app.getHttpAdapter().getInstance();

  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(options?.headers ?? {})) {
    normalizedHeaders[k.toLowerCase()] = v;
  }

  let rawBody: Buffer | undefined;
  if (options?.body !== undefined) {
    if (Buffer.isBuffer(options.body)) {
      rawBody = options.body;
    } else {
      rawBody = Buffer.from(JSON.stringify(options.body), 'utf-8');
      if (!normalizedHeaders['content-type']) {
        normalizedHeaders['content-type'] = 'application/json';
      }
    }
    normalizedHeaders['content-length'] = String(rawBody.length);
  }

  const fakeSocket = new Socket();
  Object.defineProperty(fakeSocket, 'remoteAddress', { value: '127.0.0.1' });

  const req = new IncomingMessage(fakeSocket);
  req.method = method.toUpperCase();
  req.url = url;
  req.headers = normalizedHeaders;
  req.httpVersion = '1.1';
  req.httpVersionMajor = 1;
  req.httpVersionMinor = 1;

  if (rawBody) {
    req.push(rawBody);
  }
  req.push(null);

  const res = new ServerResponse(req);
  const chunks: Buffer[] = [];

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  res.write = ((chunk: unknown, ...args: unknown[]) => {
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
  }) as typeof res.write;

  return new Promise<InjectedResponse>((resolve, reject) => {
    res.on('error', reject);
    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const result = (origEnd as (...a: unknown[]) => ServerResponse)(chunk, ...args);
      const text = Buffer.concat(chunks).toString('utf-8');
      let parsed: unknown = text;
      const contentType = String(res.getHeader('content-type') ?? '');
      if (text && contentType.includes('application/json')) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      } else if (!text) {
        parsed = undefined;
      }

      resolve({
        status: res.statusCode,
        headers: res.getHeaders() as Record<string, string | string[] | undefined>,
        text,
        body: parsed,
      });
      return result;
    }) as typeof res.end;

    expressApp(req, res);
  });
}

export async function createTestApiApp(options?: {
  visionClient?: VisionClient;
  apiKey?: string;
  ollamaClient?: OllamaClientPort;
  ocrConfig?: LocalOcrConfig;
}): Promise<{
  app: INestApplication;
  dbService: DatabaseService;
}> {
  const testEnv = {
    PORT: 3001,
    WEB_ORIGIN: 'http://localhost:5173',
    API_PUBLIC_URL: 'http://localhost:3001',
    DATABASE_URL: 'pglite://memory',
    STORAGE_DRIVER: 'local' as const,
    S3_REGION: 'us-east-1',
    S3_BUCKET: 'volumetric-images',
    S3_FORCE_PATH_STYLE: true,
    AUTH_MODE: 'disabled' as const,
    GEMINI_API_KEY: options?.apiKey,
  };

  let builder = Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DATABASE_URL_TOKEN)
    .useValue('pglite://memory')
    .overrideProvider(STORAGE_ENV_TOKEN)
    .useValue(testEnv)
    .overrideProvider(VISION_CONFIG_TOKEN)
    .useValue({
      apiKey: options?.apiKey,
      client: options?.visionClient,
      baseDelayMs: 5,
      maxRetries: 3,
    })
    .overrideProvider(OLLAMA_CONFIG_TOKEN)
    .useValue({
      baseUrl: 'http://127.0.0.1:11434',
      defaultTimeoutMs: 120000,
    })
    .overrideProvider(LOCAL_OCR_CONFIG_TOKEN)
    .useValue(options?.ocrConfig ?? {});

  if (options?.ollamaClient) {
    builder = builder.overrideProvider(OllamaClient).useValue(options.ollamaClient);
  }

  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication();
  app.use(
    '/api/v1/uploads/local',
    express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '10mb' }),
  );
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();

  const dbService = moduleRef.get(DatabaseService);
  return { app, dbService };
}
