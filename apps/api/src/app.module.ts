import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AUTH_CONFIG_TOKEN, TrainerAuthGuard } from './common/auth.guard';
import { loadEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { LocalAiModule } from './local-ai/local-ai.module';
import { MappingsModule } from './mappings/mappings.module';
import { SessionsModule } from './sessions/sessions.module';
import { StudentsModule } from './students/students.module';
import { TranscriptionsModule } from './transcriptions/transcriptions.module';

@Module({
  imports: [
    DatabaseModule,
    StudentsModule,
    MappingsModule,
    LocalAiModule,
    TranscriptionsModule,
    SessionsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: AUTH_CONFIG_TOKEN,
      useFactory: () => {
        const env = loadEnv();
        return {
          mode: env.AUTH_MODE,
          token: env.API_AUTH_TOKEN,
        };
      },
    },
    {
      provide: APP_GUARD,
      useClass: TrainerAuthGuard,
    },
  ],
})
export class AppModule {}
