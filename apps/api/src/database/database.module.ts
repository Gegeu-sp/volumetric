import { Global, Module } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { DATABASE_URL_TOKEN, DatabaseService } from './database.service';

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_URL_TOKEN,
      useFactory: () => loadEnv().DATABASE_URL,
    },
    DatabaseService,
  ],
  exports: [DatabaseService, DATABASE_URL_TOKEN],
})
export class DatabaseModule {}
