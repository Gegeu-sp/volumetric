import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  StartBenchmarkSchema,
  UpdateAiProviderPreferenceSchema,
  type StartBenchmarkInput,
  type UpdateAiProviderPreferenceInput,
} from '@volumetric/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BenchmarkService, type BenchmarkRunDto } from './benchmark.service';
import {
  LocalAiService,
  type AiProviderPreferenceDto,
  type LocalModelDescriptorDto,
} from './local-ai.service';

@Controller('local-ai')
export class LocalAiController {
  constructor(
    @Inject(LocalAiService) private readonly localAiService: LocalAiService,
    @Inject(BenchmarkService) private readonly benchmarkService: BenchmarkService,
  ) {}

  @Get('status')
  getStatus() {
    return this.localAiService.getStatus();
  }

  @Get('models')
  listModels(): Promise<{ baseUrl: string; models: LocalModelDescriptorDto[] }> {
    return this.localAiService.listModels();
  }

  @Get('preferences')
  getPreferences(): Promise<AiProviderPreferenceDto> {
    return this.localAiService.getPreferences();
  }

  @Patch('preferences')
  updatePreferences(
    @Body(new ZodValidationPipe(UpdateAiProviderPreferenceSchema))
    body: UpdateAiProviderPreferenceInput,
  ): Promise<AiProviderPreferenceDto> {
    return this.localAiService.updatePreferences(body);
  }

  @Post('benchmarks')
  @HttpCode(202)
  startBenchmark(
    @Body(new ZodValidationPipe(StartBenchmarkSchema)) body: StartBenchmarkInput,
  ): Promise<BenchmarkRunDto> {
    return this.benchmarkService.startBenchmark(body);
  }

  @Get('benchmarks/:runId')
  getBenchmark(
    @Param('runId', new ParseUUIDPipe()) runId: string,
  ): BenchmarkRunDto {
    return this.benchmarkService.getBenchmark(runId);
  }

  @Post('benchmarks/:runId/cancel')
  @HttpCode(200)
  cancelBenchmark(
    @Param('runId', new ParseUUIDPipe()) runId: string,
  ): BenchmarkRunDto {
    return this.benchmarkService.cancelBenchmark(runId);
  }
}
