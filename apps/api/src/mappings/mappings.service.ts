import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { asc, eq, sql } from 'drizzle-orm';
import type {
  MuscleGroup,
  UpdateMappingInput,
  UpsertMappingInput,
} from '@volumetric/shared';
import { DatabaseService } from '../database/database.service';
import { exerciseMuscleMappings } from '../database/schema';

export interface MuscleMappingDto {
  id: string;
  exerciseKeyword: string;
  muscleGroup: MuscleGroup;
  defaultIncludeInVolume: boolean;
  createdAt: string;
}

@Injectable()
export class MappingsService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
  ) {}

  async list(): Promise<MuscleMappingDto[]> {
    const rows = await this.dbService.db
      .select()
      .from(exerciseMuscleMappings)
      .orderBy(asc(exerciseMuscleMappings.exerciseKeyword));

    return rows.map((r) => ({
      id: r.id,
      exerciseKeyword: r.exerciseKeyword,
      muscleGroup: r.muscleGroup as MuscleGroup,
      defaultIncludeInVolume: r.defaultIncludeInVolume,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async upsert(input: UpsertMappingInput): Promise<MuscleMappingDto> {
    const keyword = input.exerciseKeyword.trim().toUpperCase();
    const existing = await this.dbService.db
      .select()
      .from(exerciseMuscleMappings)
      .where(
        sql`UPPER(TRIM(${exerciseMuscleMappings.exerciseKeyword})) = UPPER(TRIM(${keyword}))`,
      );

    if (existing[0]) {
      const [updated] = await this.dbService.db
        .update(exerciseMuscleMappings)
        .set({
          exerciseKeyword: keyword,
          muscleGroup: input.muscleGroup,
          defaultIncludeInVolume:
            input.defaultIncludeInVolume ?? existing[0].defaultIncludeInVolume,
        })
        .where(eq(exerciseMuscleMappings.id, existing[0].id))
        .returning();

      return {
        id: updated.id,
        exerciseKeyword: updated.exerciseKeyword,
        muscleGroup: updated.muscleGroup as MuscleGroup,
        defaultIncludeInVolume: updated.defaultIncludeInVolume,
        createdAt: updated.createdAt.toISOString(),
      };
    }

    const [inserted] = await this.dbService.db
      .insert(exerciseMuscleMappings)
      .values({
        exerciseKeyword: keyword,
        muscleGroup: input.muscleGroup,
        defaultIncludeInVolume: input.defaultIncludeInVolume ?? true,
      })
      .returning();

    return {
      id: inserted.id,
      exerciseKeyword: inserted.exerciseKeyword,
      muscleGroup: inserted.muscleGroup as MuscleGroup,
      defaultIncludeInVolume: inserted.defaultIncludeInVolume,
      createdAt: inserted.createdAt.toISOString(),
    };
  }

  async update(mappingId: string, input: UpdateMappingInput): Promise<MuscleMappingDto> {
    const [existing] = await this.dbService.db
      .select()
      .from(exerciseMuscleMappings)
      .where(eq(exerciseMuscleMappings.id, mappingId));

    if (!existing) {
      throw new NotFoundException({
        code: 'MAPPING_NOT_FOUND',
        message: 'Regra de mapeamento não encontrada.',
      });
    }

    const [updated] = await this.dbService.db
      .update(exerciseMuscleMappings)
      .set({
        muscleGroup: input.muscleGroup ?? existing.muscleGroup,
        defaultIncludeInVolume:
          input.defaultIncludeInVolume ?? existing.defaultIncludeInVolume,
      })
      .where(eq(exerciseMuscleMappings.id, mappingId))
      .returning();

    return {
      id: updated.id,
      exerciseKeyword: updated.exerciseKeyword,
      muscleGroup: updated.muscleGroup as MuscleGroup,
      defaultIncludeInVolume: updated.defaultIncludeInVolume,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async remove(mappingId: string): Promise<void> {
    const deleted = await this.dbService.db
      .delete(exerciseMuscleMappings)
      .where(eq(exerciseMuscleMappings.id, mappingId))
      .returning({ id: exerciseMuscleMappings.id });

    if (deleted.length === 0) {
      throw new NotFoundException({
        code: 'MAPPING_NOT_FOUND',
        message: 'Regra de mapeamento não encontrada.',
      });
    }
  }
}
