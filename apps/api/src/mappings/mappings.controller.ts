import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  UpdateMappingSchema,
  UpsertMappingSchema,
  type UpdateMappingInput,
  type UpsertMappingInput,
} from '@volumetric/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MappingsService, type MuscleMappingDto } from './mappings.service';

@Controller('mappings')
export class MappingsController {
  constructor(
    @Inject(MappingsService) private readonly mappingsService: MappingsService,
  ) {}

  @Get()
  list(): Promise<MuscleMappingDto[]> {
    return this.mappingsService.list();
  }

  @Post()
  upsert(
    @Body(new ZodValidationPipe(UpsertMappingSchema)) body: UpsertMappingInput,
  ): Promise<MuscleMappingDto> {
    return this.mappingsService.upsert(body);
  }

  @Patch(':mappingId')
  update(
    @Param('mappingId', new ParseUUIDPipe()) mappingId: string,
    @Body(new ZodValidationPipe(UpdateMappingSchema)) body: UpdateMappingInput,
  ): Promise<MuscleMappingDto> {
    return this.mappingsService.update(mappingId, body);
  }

  @Delete(':mappingId')
  @HttpCode(204)
  remove(@Param('mappingId', new ParseUUIDPipe()) mappingId: string): Promise<void> {
    return this.mappingsService.remove(mappingId);
  }
}
