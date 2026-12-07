import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  AnalyzeTranscriptionSchema,
  DemoTranscriptionSchema,
  PresignUploadSchema,
  type AnalyzeTranscriptionInput,
  type DemoTranscriptionInput,
  type PresignUploadInput,
} from '@volumetric/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StorageService } from '../storage/storage.service';
import {
  TranscriptionsService,
  type TranscriptionDraftDto,
} from './transcriptions.service';

@Controller()
export class TranscriptionsController {
  constructor(
    @Inject(TranscriptionsService)
    private readonly transcriptionsService: TranscriptionsService,
    @Inject(StorageService)
    private readonly storageService: StorageService,
  ) {}

  @Post('uploads/presign')
  @HttpCode(200)
  presignUpload(
    @Body(new ZodValidationPipe(PresignUploadSchema)) body: PresignUploadInput,
  ) {
    return this.transcriptionsService.presignUpload(body);
  }

  @Put('uploads/local/:objectKey')
  @HttpCode(200)
  async uploadLocal(
    @Param('objectKey') encodedKey: string,
    @Req() req: Request,
  ): Promise<{ ok: true; objectKey: string }> {
    const objectKey = decodeURIComponent(encodedKey);
    const contentType = (req.headers['content-type'] ?? '').split(';')[0].trim();
    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(contentType)) {
      throw new BadRequestException({
        code: 'INVALID_MIME_TYPE',
        message: 'Tipo de imagem não permitido.',
      });
    }

    const bodyBuffer = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : '');

    if (bodyBuffer.length === 0) {
      throw new BadRequestException({
        code: 'EMPTY_UPLOAD',
        message: 'Arquivo de imagem vazio.',
      });
    }

    await this.storageService.saveLocalObject(objectKey, bodyBuffer, contentType);
    return { ok: true, objectKey };
  }

  @Get('uploads/local/:objectKey')
  async readLocal(
    @Param('objectKey') encodedKey: string,
    @Res() res: Response,
  ): Promise<void> {
    const objectKey = decodeURIComponent(encodedKey);
    const stored = await this.storageService.getObjectBytes(objectKey);
    res.setHeader('Content-Type', stored.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(stored.bytes);
  }

  @Post('transcriptions/analyze')
  @HttpCode(200)
  analyze(
    @Body(new ZodValidationPipe(AnalyzeTranscriptionSchema))
    body: AnalyzeTranscriptionInput,
  ): Promise<TranscriptionDraftDto> {
    return this.transcriptionsService.analyze(body);
  }

  @Post('transcriptions/demo')
  @HttpCode(200)
  demo(
    @Body(new ZodValidationPipe(DemoTranscriptionSchema))
    body: DemoTranscriptionInput,
  ): Promise<TranscriptionDraftDto> {
    return this.transcriptionsService.demo(body);
  }
}
