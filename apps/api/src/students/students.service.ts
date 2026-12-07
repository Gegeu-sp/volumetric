import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import type { CreateStudentInput, UpdateStudentInput } from '@volumetric/shared';
import { DatabaseService } from '../database/database.service';
import { students, workoutSessions } from '../database/schema';

export interface StudentSummaryDto {
  id: string;
  studentCode: string;
  fullName: string;
  notes: string | null;
  sessionCount: number;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class StudentsService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
  ) {}

  async list(query?: string): Promise<StudentSummaryDto[]> {
    const trimmed = query?.trim();

    const rows = await this.dbService.db
      .select({
        id: students.id,
        studentCode: students.studentCode,
        fullName: students.fullName,
        notes: students.notes,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
        sessionCount: sql<number>`COUNT(${workoutSessions.id})::int`,
      })
      .from(students)
      .leftJoin(workoutSessions, eq(workoutSessions.studentId, students.id))
      .where(
        trimmed
          ? or(
              ilike(students.fullName, `%${trimmed}%`),
              ilike(students.studentCode, `%${trimmed}%`),
            )
          : undefined,
      )
      .groupBy(students.id)
      .orderBy(desc(students.createdAt));

    return rows.map((r) => ({
      id: r.id,
      studentCode: r.studentCode,
      fullName: r.fullName,
      notes: r.notes ?? null,
      sessionCount: Number(r.sessionCount ?? 0),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async getById(studentId: string): Promise<StudentSummaryDto> {
    const rows = await this.dbService.db
      .select({
        id: students.id,
        studentCode: students.studentCode,
        fullName: students.fullName,
        notes: students.notes,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
        sessionCount: sql<number>`COUNT(${workoutSessions.id})::int`,
      })
      .from(students)
      .leftJoin(workoutSessions, eq(workoutSessions.studentId, students.id))
      .where(eq(students.id, studentId))
      .groupBy(students.id);

    const row = rows[0];
    if (!row) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno não encontrado.',
      });
    }

    return {
      id: row.id,
      studentCode: row.studentCode,
      fullName: row.fullName,
      notes: row.notes ?? null,
      sessionCount: Number(row.sessionCount ?? 0),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async create(input: CreateStudentInput): Promise<StudentSummaryDto> {
    const studentCode = input.studentCode.trim();
    const fullName = input.fullName.trim().toUpperCase();
    const notes = input.notes?.trim() ? input.notes.trim() : null;

    await this.ensureUniqueCode(studentCode);

    const [inserted] = await this.dbService.db
      .insert(students)
      .values({
        studentCode,
        fullName,
        notes,
      })
      .returning();

    return {
      id: inserted.id,
      studentCode: inserted.studentCode,
      fullName: inserted.fullName,
      notes: inserted.notes ?? null,
      sessionCount: 0,
      createdAt: inserted.createdAt.toISOString(),
      updatedAt: inserted.updatedAt.toISOString(),
    };
  }

  async update(studentId: string, input: UpdateStudentInput): Promise<StudentSummaryDto> {
    const existing = await this.getById(studentId);

    const nextCode = input.studentCode !== undefined ? input.studentCode.trim() : existing.studentCode;
    const nextName =
      input.fullName !== undefined ? input.fullName.trim().toUpperCase() : existing.fullName;
    const nextNotes =
      input.notes !== undefined
        ? input.notes?.trim()
          ? input.notes.trim()
          : null
        : existing.notes;

    if (input.studentCode !== undefined) {
      await this.ensureUniqueCode(nextCode, studentId);
    }

    await this.dbService.db
      .update(students)
      .set({
        studentCode: nextCode,
        fullName: nextName,
        notes: nextNotes,
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId));

    return this.getById(studentId);
  }

  async remove(studentId: string): Promise<void> {
    const deleted = await this.dbService.db
      .delete(students)
      .where(eq(students.id, studentId))
      .returning({ id: students.id });

    if (deleted.length === 0) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno não encontrado.',
      });
    }
  }

  private async ensureUniqueCode(code: string, excludeId?: string): Promise<void> {
    const matches = await this.dbService.db
      .select({
        id: students.id,
        fullName: students.fullName,
        studentCode: students.studentCode,
      })
      .from(students)
      .where(sql`LOWER(TRIM(${students.studentCode})) = LOWER(TRIM(${code}))`);

    const conflict = matches.find((m) => m.id !== excludeId);
    if (conflict) {
      throw new ConflictException({
        code: 'DUPLICATE_STUDENT_CODE',
        message: `O código #${code} já está em uso por ${conflict.fullName}.`,
      });
    }
  }
}
