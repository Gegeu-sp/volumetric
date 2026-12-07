import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  CYCLE_DEMO_MAP,
  DEMO_EXERCISES_BASE,
  matchMuscleGroup,
  normalizeExerciseType,
  normalizeLoadKg,
  type AnalyzeTranscriptionInput,
  type DemoTranscriptionInput,
  type DraftExerciseInput,
  type MuscleGroup,
  type PresignUploadInput,
} from '@volumetric/shared';
import { DatabaseService } from '../database/database.service';
import { students } from '../database/schema';
import { MappingsService } from '../mappings/mappings.service';
import { StorageService } from '../storage/storage.service';
import { VisionService } from '../vision/vision.service';

export interface TranscriptionDraftDto {
  splitLabel: string;
  cycleReference: string;
  fromAI: boolean;
  exercises: DraftExerciseInput[];
  rawAiResponse: Record<string, unknown>;
}

@Injectable()
export class TranscriptionsService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(StorageService) private readonly storageService: StorageService,
    @Inject(VisionService) private readonly visionService: VisionService,
    @Inject(MappingsService) private readonly mappingsService: MappingsService,
  ) {}

  async presignUpload(input: PresignUploadInput) {
    const [student] = await this.dbService.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, input.studentId));

    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno não encontrado.',
      });
    }

    return this.storageService.createPresignedUpload(input);
  }

  async analyze(input: AnalyzeTranscriptionInput): Promise<TranscriptionDraftDto> {
    const [student] = await this.dbService.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, input.studentId));

    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Aluno não encontrado.',
      });
    }

    const [structureImage, executionImage, dbMappings] = await Promise.all([
      input.structureImageKey
        ? this.storageService.getObjectBytes(input.structureImageKey)
        : Promise.resolve(undefined),
      input.executionImageKey
        ? this.storageService.getObjectBytes(input.executionImageKey)
        : Promise.resolve(undefined),
      this.mappingsService.list(),
    ]);

    const { parsed, raw } = await this.visionService.transcribeImages({
      structureImage,
      executionImage,
      cycleRule: input.cycleRule,
    });

    const exercises: DraftExerciseInput[] = parsed.exercises.map((ex, idx) => {
      const normalizedType = normalizeExerciseType(ex.type);
      const isPrincipal = normalizedType === 'Principal';
      const mappedMuscle: MuscleGroup = matchMuscleGroup(
        ex.name,
        ex.equipment,
        ex.suggested_muscle_group,
        dbMappings,
      );

      return {
        sequenceOrder: ex.sequence || idx + 1,
        exerciseName: ex.name,
        equipment: ex.equipment ?? null,
        exerciseType: normalizedType,
        muscleGroup: mappedMuscle,
        includeInVolume: input.ignoreWarmup ? isPrincipal : true,
        sets: Math.max(0, Math.trunc(ex.sets)),
        repsPerSet: Math.max(0, Math.trunc(ex.reps)),
        loadKg: normalizeLoadKg(ex.load_kg),
        notes: ex.notes ?? null,
      };
    });

    return {
      splitLabel: parsed.metadata.workout_split || 'Treino Transcrito',
      cycleReference: parsed.metadata.cycle_detected || '',
      fromAI: true,
      exercises,
      rawAiResponse: raw,
    };
  }

  async demo(input: DemoTranscriptionInput): Promise<TranscriptionDraftDto> {
    const dbMappings = await this.mappingsService.list();
    const cycle = CYCLE_DEMO_MAP[input.cycleRule] ?? CYCLE_DEMO_MAP.header;

    const exercises: DraftExerciseInput[] = DEMO_EXERCISES_BASE.map((item) => {
      const mappedMuscle = matchMuscleGroup(
        item.name,
        item.equipment,
        item.suggestedMuscleGroup,
        dbMappings,
      );
      return {
        sequenceOrder: item.sequence,
        exerciseName: item.name,
        equipment: item.equipment,
        exerciseType: item.type,
        muscleGroup: mappedMuscle,
        includeInVolume: input.ignoreWarmup ? item.type === 'Principal' : true,
        sets: item.setsOverride ?? cycle.sets,
        repsPerSet: item.repsOverride ?? cycle.reps,
        loadKg: item.loadKg,
        notes: item.notes,
      };
    });

    const rawAiResponse = {
      metadata: {
        detected_student_name: 'SUELI MENEZES PAIE',
        detected_student_code: '14098',
        workout_split: 'Parcela C',
        cycle_detected: cycle.label,
        confidence_notes: 'Demonstração offline gerada a partir das capturas de referência.',
      },
      exercises: exercises.map((ex) => ({
        sequence: ex.sequenceOrder,
        name: ex.exerciseName,
        equipment: ex.equipment ?? null,
        type: ex.exerciseType,
        sets: ex.sets,
        reps: ex.repsPerSet,
        load_kg: ex.loadKg ?? null,
        suggested_muscle_group: ex.muscleGroup,
        include_in_volume: ex.includeInVolume,
        notes: ex.notes ?? null,
      })),
    };

    return {
      splitLabel: 'Parcela C',
      cycleReference: cycle.label,
      fromAI: true,
      exercises,
      rawAiResponse,
    };
  }
}
