import { Inject, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createWorker } from 'tesseract.js';

export const LOCAL_OCR_CONFIG_TOKEN = Symbol('LOCAL_OCR_CONFIG_TOKEN');

export interface LocalOcrConfig {
  cachePath?: string;
  recognizeImpl?: (imageBuffer: Buffer) => Promise<string>;
}

export interface LocalOcrPort {
  extractText(images: Buffer[]): Promise<string>;
}

@Injectable()
export class LocalOcrService implements LocalOcrPort {
  private readonly cachePath: string;
  private readonly recognizeImpl?: (imageBuffer: Buffer) => Promise<string>;

  constructor(@Inject(LOCAL_OCR_CONFIG_TOKEN) config: LocalOcrConfig = {}) {
    this.cachePath = config.cachePath ?? resolve(process.cwd(), '.local-ocr-cache');
    this.recognizeImpl = config.recognizeImpl;
  }

  async extractText(images: Buffer[]): Promise<string> {
    if (images.length === 0) {
      throw new UnprocessableEntityException({
        code: 'OCR_NO_IMAGES',
        message: 'Nenhuma imagem fornecida para leitura prévia local.',
      });
    }

    const texts: string[] = [];

    if (this.recognizeImpl) {
      for (const buf of images) {
        const text = await this.recognizeImpl(buf);
        if (text.trim()) texts.push(text.trim());
      }
    } else {
      await mkdir(this.cachePath, { recursive: true });
      const worker = await createWorker(['por', 'eng'], 1, {
        cachePath: this.cachePath,
      });
      try {
        for (const buf of images) {
          const result = await worker.recognize(buf);
          const cleaned = (result.data.text ?? '').trim();
          if (cleaned) texts.push(cleaned);
        }
      } finally {
        await worker.terminate();
      }
    }

    const combined = texts.join('\n\n--- PRÓXIMA CAPTURA ---\n\n').trim();
    if (combined.length < 15) {
      throw new UnprocessableEntityException({
        code: 'OCR_INSUFFICIENT_TEXT',
        message:
          'A leitura prévia local extraiu texto insuficiente da imagem. Envie uma captura mais nítida, cole o texto da ficha ou utilize um modelo com visão direta.',
      });
    }

    return combined;
  }
}
