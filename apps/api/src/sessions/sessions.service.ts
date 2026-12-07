import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { asc, desc, eq, sql } from 'drizzle-orm';
import {
  calculateWorkoutMetrics,
  normalizeLoadKg,
  type CreateWorkoutSessionInput,
  type ExerciseType,
  type MuscleGroup,
  type WorkoutMetrics,
} from '@volumetric/shared';
import { DatabaseService } from '../database/database.service';
import {
  exerciseMuscleMappings,
  students,
  workoutExercises,
  workoutSessions,
} from '../database/schema';
import { StorageService } from '../storage/storage.service';
import type { StudentSummaryDto } from '../students/students.service';

export interface WorkoutExerciseDto {
  id: string;
  sequenceOrder: number;
  exerciseName: string;
  equipment: string | null;
  exerciseType: ExerciseType;
  muscleGroup: MuscleGroup;
  includeInVolume: boolean;
  sets: number;
  repsPerSet: number;
  loadKg: number | null;
  totalReps: number;
  tonnageKg: number;
}

export interface WorkoutSessionSummaryDto {
  id: string;
  studentId: string;
  workoutDate: string;
  splitLabel: string;
  cycleReference: string | null;
  totalSets: number;
  totalReps: number;
  totalTonnage: number;
  muscleGroupCount: number;
  createdAt: string;
}

export interface WorkoutSessionDetailDto extends WorkoutSessionSummaryDto {
  student: StudentSummaryDto;
  structureImageUrl: string | null;
  executionImageUrl: string | null;
  exercises: WorkoutExerciseDto[];
  metrics: WorkoutMetrics;
}

@Injectable()
export class SessionsService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(StorageService) private readonly storageService: StorageService,
  ) {}

  async listByStudent(studentId: string): Promise<WorkoutSessionSummaryDto[]> {
    const [student] = await this.dbService.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, studentId));

    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno não encontrado.',
      });
    }

    const sessions = await this.dbService.db
      .select()
      .from(workoutSessions)
      .where(eq(workoutSessions.studentId, studentId))
      .orderBy(desc(workoutSessions.workoutDate), desc(workoutSessions.createdAt));

    if (sessions.length === 0) return [];

    const counts = await this.dbService.db
      .select({
        sessionId: workoutExercises.sessionId,
        muscleGroupCount: sql<number>`COUNT(DISTINCT CASE WHEN ${workoutExercises.includeInVolume} THEN ${workoutExercises.muscleGroup} END)::int`,
      })
      .from(workoutExercises)
      .innerJoin(workoutSessions, eq(workoutSessions.id, workoutExercises.sessionId))
      .where(eq(workoutSessions.studentId, studentId))
      .groupBy(workoutExercises.sessionId);

    const countMap = new Map(counts.map((c) => [c.sessionId, Number(c.muscleGroupCount ?? 0)]));

    return sessions.map((s) => ({
      id: s.id,
      studentId: s.studentId,
      workoutDate: s.workoutDate,
      splitLabel: s.splitLabel ?? 'Treino',
      cycleReference: s.cycleReference ?? null,
      totalSets: s.totalSets,
      totalReps: s.totalReps,
      totalTonnage: Number(s.totalTonnage),
      muscleGroupCount: countMap.get(s.id) ?? 0,
      createdAt: s.createdAt.toISOString(),
    }));
  }

  async createReviewedSession(
    studentId: string,
    input: CreateWorkoutSessionInput,
  ): Promise<WorkoutSessionDetailDto> {
    const [student] = await this.dbService.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, studentId));

    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno não encontrado.',
      });
    }

    const normalizedExercises = input.exercises.map((ex, idx) => ({
      sequenceOrder: ex.sequenceOrder || idx + 1,
      exerciseName: ex.exerciseName.trim(),
      equipment: ex.equipment?.trim() ? ex.equipment.trim() : null,
      exerciseType: ex.exerciseType,
      muscleGroup: ex.muscleGroup,
      includeInVolume: ex.includeInVolume,
      sets: Math.max(0, Math.trunc(ex.sets)),
      repsPerSet: Math.max(0, Math.trunc(ex.repsPerSet)),
      loadKg: normalizeLoadKg(ex.loadKg),
    }));

    const metrics = calculateWorkoutMetrics(normalizedExercises);

    const createdSessionId = await this.dbService.db.transaction(async (tx) => {
      const [insertedSession] = await tx
        .insert(workoutSessions)
        .values({
          studentId,
          workoutDate: input.workoutDate,
          splitLabel: input.splitLabel.trim(),
          cycleReference: input.cycleReference?.trim() ? input.cycleReference.trim() : null,
          structureImageUrl: input.structureImageKey ?? null,
          executionImageUrl: input.executionImageKey ?? null,
          rawAiResponse: input.rawAiResponse ?? null,
          totalSets: metrics.totalSets,
          totalReps: metrics.totalReps,
          totalTonnage: metrics.totalTonnage.toFixed(2),
        })
        .returning({ id: workoutSessions.id });

      await tx.insert(workoutExercises).values(
        normalizedExercises.map((ex) => ({
          sessionId: insertedSession.id,
          sequenceOrder: ex.sequenceOrder,
          exerciseName: ex.exerciseName,
          equipment: ex.equipment,
          exerciseType: ex.exerciseType,
          muscleGroup: ex.muscleGroup,
          includeInVolume: ex.includeInVolume,
          sets: ex.sets,
          repsPerSet: ex.repsPerSet,
          loadKg: ex.loadKg !== null ? ex.loadKg.toFixed(2) : null,
        })),
      );

      if (input.learnMappings) {
        for (const ex of normalizedExercises) {
          const keyword = ex.exerciseName.toUpperCase();
          if (keyword.length < 3) continue;

          const existing = await tx
            .select({ id: exerciseMuscleMappings.id })
            .from(exerciseMuscleMappings)
            .where(
              sql`UPPER(TRIM(${exerciseMuscleMappings.exerciseKeyword})) = UPPER(TRIM(${keyword}))`,
            );

          if (existing[0]) {
            await tx
              .update(exerciseMuscleMappings)
              .set({ muscleGroup: ex.muscleGroup })
              .where(eq(exerciseMuscleMappings.id, existing[0].id));
          } else {
            await tx.insert(exerciseMuscleMappings).values({
              exerciseKeyword: keyword,
              muscleGroup: ex.muscleGroup,
              defaultIncludeInVolume: ex.exerciseType === 'Principal',
            });
          }
        }
      }

      return insertedSession.id;
    });

    return this.getDetail(createdSessionId);
  }

  async getDetail(sessionId: string): Promise<WorkoutSessionDetailDto> {
    const [sessionRow] = await this.dbService.db
      .select()
      .from(workoutSessions)
      .where(eq(workoutSessions.id, sessionId));

    if (!sessionRow) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Sessão de treino não encontrada.',
      });
    }

    const [studentRow] = await this.dbService.db
      .select()
      .from(students)
      .where(eq(students.id, sessionRow.studentId));

    if (!studentRow) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno associado não encontrado.',
      });
    }

    const [{ count: sessionCount }] = await this.dbService.db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(workoutSessions)
      .where(eq(workoutSessions.studentId, studentRow.id));

    const exerciseRows = await this.dbService.db
      .select()
      .from(workoutExercises)
      .where(eq(workoutExercises.sessionId, sessionId))
      .orderBy(asc(workoutExercises.sequenceOrder));

    const exercises: WorkoutExerciseDto[] = exerciseRows.map((row) => ({
      id: row.id,
      sequenceOrder: row.sequenceOrder,
      exerciseName: row.exerciseName,
      equipment: row.equipment ?? null,
      exerciseType: row.exerciseType as ExerciseType,
      muscleGroup: row.muscleGroup as MuscleGroup,
      includeInVolume: row.includeInVolume,
      sets: row.sets,
      repsPerSet: row.repsPerSet,
      loadKg: row.loadKg !== null ? Number(row.loadKg) : null,
      totalReps: Number(row.totalReps ?? 0),
      tonnageKg: Number(row.tonnageKg ?? 0),
    }));

    const metrics = calculateWorkoutMetrics(exercises);

    const [structureImageUrl, executionImageUrl] = await Promise.all([
      this.storageService.createPresignedReadUrl(sessionRow.structureImageUrl),
      this.storageService.createPresignedReadUrl(sessionRow.executionImageUrl),
    ]);

    return {
      id: sessionRow.id,
      studentId: sessionRow.studentId,
      workoutDate: sessionRow.workoutDate,
      splitLabel: sessionRow.splitLabel ?? 'Treino',
      cycleReference: sessionRow.cycleReference ?? null,
      totalSets: sessionRow.totalSets,
      totalReps: sessionRow.totalReps,
      totalTonnage: Number(sessionRow.totalTonnage),
      muscleGroupCount: metrics.muscleGroups.length,
      createdAt: sessionRow.createdAt.toISOString(),
      student: {
        id: studentRow.id,
        studentCode: studentRow.studentCode,
        fullName: studentRow.fullName,
        notes: studentRow.notes ?? null,
        sessionCount: Number(sessionCount ?? 0),
        createdAt: studentRow.createdAt.toISOString(),
        updatedAt: studentRow.updatedAt.toISOString(),
      },
      structureImageUrl,
      executionImageUrl,
      exercises,
      metrics,
    };
  }

  async remove(sessionId: string): Promise<void> {
    const deleted = await this.dbService.db
      .delete(workoutSessions)
      .where(eq(workoutSessions.id, sessionId))
      .returning({ id: workoutSessions.id });

    if (deleted.length === 0) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Sessão de treino não encontrada.',
      });
    }
  }
}
