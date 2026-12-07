import { Module } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { VISION_CONFIG_TOKEN, VisionService } from './vision.service';

@Module({
  providers: [
    {
      provide: VISION_CONFIG_TOKEN,
      useFactory: () => ({
        apiKey: loadEnv().GEMINI_API_KEY,
      }),
    },
    VisionService,
  ],
  exports: [VisionService, VISION_CONFIG_TOKEN],
})
export class VisionModule {}
