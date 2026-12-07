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
  Query,
} from '@nestjs/common';
import {
  CreateStudentSchema,
  UpdateStudentSchema,
  type CreateStudentInput,
  type UpdateStudentInput,
} from '@volumetric/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StudentsService, type StudentSummaryDto } from './students.service';

@Controller('students')
export class StudentsController {
  constructor(
    @Inject(StudentsService) private readonly studentsService: StudentsService,
  ) {}

  @Get()
  list(@Query('q') q?: string): Promise<StudentSummaryDto[]> {
    return this.studentsService.list(q);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(CreateStudentSchema)) body: CreateStudentInput,
  ): Promise<StudentSummaryDto> {
    return this.studentsService.create(body);
  }

  @Get(':studentId')
  getById(@Param('studentId', new ParseUUIDPipe()) studentId: string): Promise<StudentSummaryDto> {
    return this.studentsService.getById(studentId);
  }

  @Patch(':studentId')
  update(
    @Param('studentId', new ParseUUIDPipe()) studentId: string,
    @Body(new ZodValidationPipe(UpdateStudentSchema)) body: UpdateStudentInput,
  ): Promise<StudentSummaryDto> {
    return this.studentsService.update(studentId, body);
  }

  @Delete(':studentId')
  @HttpCode(204)
  remove(@Param('studentId', new ParseUUIDPipe()) studentId: string): Promise<void> {
    return this.studentsService.remove(studentId);
  }
}
