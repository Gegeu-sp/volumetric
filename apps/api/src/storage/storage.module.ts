import { Module } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { STORAGE_ENV_TOKEN, StorageService } from './storage.service';

@Module({
  providers: [
    {
      provide: STORAGE_ENV_TOKEN,
      useFactory: () => loadEnv(),
    },
    StorageService,
  ],
  exports: [StorageService, STORAGE_ENV_TOKEN],
})
export class StorageModule {}
