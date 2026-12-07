import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  CreateWorkoutSessionSchema,
  type CreateWorkoutSessionInput,
} from '@volumetric/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  SessionsService,
  type WorkoutSessionDetailDto,
  type WorkoutSessionSummaryDto,
} from './sessions.service';

@Controller()
export class SessionsController {
  constructor(
    @Inject(SessionsService) private readonly sessionsService: SessionsService,
  ) {}

  @Get('students/:studentId/sessions')
  listByStudent(
    @Param('studentId', new ParseUUIDPipe()) studentId: string,
  ): Promise<WorkoutSessionSummaryDto[]> {
    return this.sessionsService.listByStudent(studentId);
  }

  @Post('students/:studentId/sessions')
  createReviewedSession(
    @Param('studentId', new ParseUUIDPipe()) studentId: string,
    @Body(new ZodValidationPipe(CreateWorkoutSessionSchema))
    body: CreateWorkoutSessionInput,
  ): Promise<WorkoutSessionDetailDto> {
    return this.sessionsService.createReviewedSession(studentId, body);
  }

  @Get('sessions/:sessionId')
  getDetail(
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ): Promise<WorkoutSessionDetailDto> {
    return this.sessionsService.getDetail(sessionId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(204)
  remove(@Param('sessionId', new ParseUUIDPipe()) sessionId: string): Promise<void> {
    return this.sessionsService.remove(sessionId);
  }
}
