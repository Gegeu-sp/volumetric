import { Module } from '@nestjs/common';
import { MappingsModule } from '../mappings/mappings.module';
import { StorageModule } from '../storage/storage.module';
import { VisionModule } from '../vision/vision.module';
import { TranscriptionsController } from './transcriptions.controller';
import { TranscriptionsService } from './transcriptions.service';

@Module({
  imports: [StorageModule, VisionModule, MappingsModule],
  controllers: [TranscriptionsController],
  providers: [TranscriptionsService],
})
export class TranscriptionsModule {}
