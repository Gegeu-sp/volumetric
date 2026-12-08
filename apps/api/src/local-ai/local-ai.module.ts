import { Module } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { MappingsModule } from '../mappings/mappings.module';
import { StorageModule } from '../storage/storage.module';
import { BenchmarkService } from './benchmark.service';
import { LocalAiController } from './local-ai.controller';
import { LocalAiService } from './local-ai.service';
import { LOCAL_OCR_CONFIG_TOKEN, LocalOcrService } from './local-ocr.service';
import { OLLAMA_CONFIG_TOKEN, OllamaClient } from './ollama.client';

@Module({
  imports: [StorageModule, MappingsModule],
  controllers: [LocalAiController],
  providers: [
    {
      provide: OLLAMA_CONFIG_TOKEN,
      useFactory: () => {
        const env = loadEnv();
        return {
          baseUrl: env.OLLAMA_BASE_URL,
          defaultTimeoutMs: env.OLLAMA_TIMEOUT_MS,
        };
      },
    },
    {
      provide: LOCAL_OCR_CONFIG_TOKEN,
      useValue: {},
    },
    OllamaClient,
    LocalOcrService,
    LocalAiService,
    BenchmarkService,
  ],
  exports: [
    LocalAiService,
    BenchmarkService,
    OllamaClient,
    LocalOcrService,
    OLLAMA_CONFIG_TOKEN,
    LOCAL_OCR_CONFIG_TOKEN,
  ],
})
export class LocalAiModule {}
