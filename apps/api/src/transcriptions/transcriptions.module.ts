import { Module } from '@nestjs/common';
import { LocalAiModule } from '../local-ai/local-ai.module';
import { MappingsModule } from '../mappings/mappings.module';
import { StorageModule } from '../storage/storage.module';
import { VisionModule } from '../vision/vision.module';
import { TranscriptionsController } from './transcriptions.controller';
import { TranscriptionsService } from './transcriptions.service';

@Module({
  imports: [StorageModule, VisionModule, MappingsModule, LocalAiModule],
  controllers: [TranscriptionsController],
  providers: [TranscriptionsService],
})
export class TranscriptionsModule {}
