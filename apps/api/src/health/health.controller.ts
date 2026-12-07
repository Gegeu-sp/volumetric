import { Controller, Get, Inject } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { DatabaseService } from '../database/database.service';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
  ) {}

  @Get()
  async check(): Promise<{ status: 'ok'; database: 'up'; storage: 's3' | 'local' }> {
    await this.dbService.ping();
    const env = loadEnv();
    return {
      status: 'ok',
      database: 'up',
      storage: env.STORAGE_DRIVER,
    };
  }
}
