import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  CYCLE_DEMO_MAP,
  DEMO_EXERCISES_BASE,
  DEMO_MULTI_CYCLES,
  matchMuscleGroup,
  normalizeExerciseType,
  normalizeLoadKg,
  type AiProviderType,
  type AnalyzeTranscriptionInput,
  type DemoTranscriptionInput,
  type DraftExerciseInput,
  type ExerciseCycleEntry,
  type ExtractionMode,
  type MuscleGroup,
  type PresignUploadInput,
  type VisionTranscriptionPayload,
  type WorkoutCycleDefinition,
} from '@volumetric/shared';
import { DatabaseService } from '../database/database.service';
import { students } from '../database/schema';
import { LocalAiService } from '../local-ai/local-ai.service';
import { MappingsService } from '../mappings/mappings.service';
import { StorageService } from '../storage/storage.service';
import { VisionService } from '../vision/vision.service';

export interface TranscriptionDraftDto {
  splitLabel: string;
  cycleReference: string;
  fromAI: boolean;
  provider?: AiProviderType;
  model?: string;
  extractionMode?: ExtractionMode;
  durationMs?: number;
  cycles?: WorkoutCycleDefinition[];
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
    @Inject(LocalAiService) private readonly localAiService: LocalAiService,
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

    const prefs = await this.localAiService.getPreferences();
    const provider: AiProviderType = input.provider ?? prefs.provider ?? 'cloud';

    const [structureImage, executionImage, dbMappings] = await Promise.all([
      input.structureImageKey
        ? this.storageService.getObjectBytes(input.structureImageKey)
        : Promise.resolve(undefined),
      input.executionImageKey
        ? this.storageService.getObjectBytes(input.executionImageKey)
        : Promise.resolve(undefined),
      this.mappingsService.list(),
    ]);

    if (provider === 'local') {
      const model = input.localModel ?? prefs.defaultLocalModel;
      if (!model) {
        throw new BadRequestException({
          code: 'LOCAL_MODEL_REQUIRED',
          message: 'Selecione um modelo Ollama local antes de transcrever.',
        });
      }

      const localResult = await this.localAiService.transcribeWithLocalModel({
        model,
        cycleRule: input.cycleRule,
        structureImage,
        executionImage,
        rawStructureText: input.rawStructureText,
        rawExecutionText: input.rawExecutionText,
        timeoutMs: prefs.timeoutMs,
      });

      const { exercises, cycles } = mapVisionPayloadToDraft(
        localResult.parsed,
        dbMappings,
        input.ignoreWarmup,
      );

      return {
        splitLabel: localResult.parsed.metadata.workout_split || 'Treino Transcrito',
        cycleReference: localResult.parsed.metadata.cycle_detected || '',
        fromAI: true,
        provider: 'local',
        model,
        extractionMode: localResult.extractionMode,
        durationMs: localResult.durationMs,
        ...(cycles.length > 0 ? { cycles } : {}),
        exercises,
        rawAiResponse: {
          provider: 'local',
          model,
          extractionMode: localResult.extractionMode,
          durationMs: localResult.durationMs,
          rawOutput: localResult.raw,
        },
      };
    }

    if (!structureImage && !executionImage) {
      throw new BadRequestException({
        code: 'CLOUD_IMAGES_REQUIRED',
        message: 'Envie ao menos uma imagem para transcrição com IA em nuvem.',
      });
    }

    const startedAt = Date.now();
    const { parsed, raw } = await this.visionService.transcribeImages({
      structureImage,
      executionImage,
      cycleRule: input.cycleRule,
    });
    const durationMs = Date.now() - startedAt;

    const { exercises, cycles } = mapVisionPayloadToDraft(
      parsed,
      dbMappings,
      input.ignoreWarmup,
    );

    return {
      splitLabel: parsed.metadata.workout_split || 'Treino Transcrito',
      cycleReference: parsed.metadata.cycle_detected || '',
      fromAI: true,
      provider: 'cloud',
      model: 'gemini-3-flash-preview',
      extractionMode: 'vision',
      durationMs,
      ...(cycles.length > 0 ? { cycles } : {}),
      exercises,
      rawAiResponse: {
        provider: 'cloud',
        model: 'gemini-3-flash-preview',
        extractionMode: 'vision',
        durationMs,
        rawOutput: raw,
      },
    };
  }

  async demo(input: DemoTranscriptionInput): Promise<TranscriptionDraftDto> {
    const dbMappings = await this.mappingsService.list();
    const cycle = CYCLE_DEMO_MAP[input.cycleRule] ?? CYCLE_DEMO_MAP.header;
    const isMultiCycle = input.cycleRule === 'all';
    const demoCycles: WorkoutCycleDefinition[] | undefined = isMultiCycle
      ? DEMO_MULTI_CYCLES.map((c) => ({ ...c }))
      : undefined;

    const exercises: DraftExerciseInput[] = DEMO_EXERCISES_BASE.map((item) => {
      const mappedMuscle = matchMuscleGroup(
        item.name,
        item.equipment,
        item.suggestedMuscleGroup,
        dbMappings,
      );
      const itemCycles: ExerciseCycleEntry[] | undefined = isMultiCycle
        ? DEMO_MULTI_CYCLES.map((c) => ({
            cycleNumber: c.cycleNumber,
            cycleLabel: c.label,
            sets: item.setsOverride ?? c.defaultSets,
            repsPerSet: item.repsOverride ?? c.defaultReps,
            loadKg: item.loadKg,
          }))
        : undefined;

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
        ...(itemCycles ? { cycles: itemCycles } : {}),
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
      ...(demoCycles ? { cycles: demoCycles } : {}),
      exercises,
      rawAiResponse,
    };
  }
}

function mapVisionPayloadToDraft(
  payload: VisionTranscriptionPayload,
  dbMappings: Awaited<ReturnType<MappingsService['list']>>,
  ignoreWarmup: boolean,
): { exercises: DraftExerciseInput[]; cycles: WorkoutCycleDefinition[] } {
  const cycleMap = new Map<number, WorkoutCycleDefinition>();

  for (const metaCycle of payload.metadata.cycles_detected ?? []) {
    cycleMap.set(metaCycle.cycle_number, {
      cycleNumber: metaCycle.cycle_number,
      label: metaCycle.label,
      defaultSets: metaCycle.default_sets ?? null,
      defaultReps: metaCycle.default_reps ?? null,
      includeInVolume: true,
    });
  }

  for (const ex of payload.exercises) {
    for (const c of ex.cycles ?? []) {
      if (!cycleMap.has(c.cycle_number)) {
        cycleMap.set(c.cycle_number, {
          cycleNumber: c.cycle_number,
          label: c.cycle_label?.trim() || `Ciclo ${c.cycle_number}`,
          includeInVolume: true,
        });
      }
    }
  }

  const cycles = Array.from(cycleMap.values()).sort(
    (a, b) => a.cycleNumber - b.cycleNumber,
  );

  const exercises: DraftExerciseInput[] = payload.exercises.map((ex, idx) => {
    const normalizedType = normalizeExerciseType(ex.type);
    const isPrincipal = normalizedType === 'Principal';
    const mappedMuscle: MuscleGroup = matchMuscleGroup(
      ex.name,
      ex.equipment,
      ex.suggested_muscle_group,
      dbMappings,
    );
    const baseSets = Math.max(0, Math.trunc(ex.sets));
    const baseReps = Math.max(0, Math.trunc(ex.reps));
    const baseLoad = normalizeLoadKg(ex.load_kg);

    let exerciseCycles: ExerciseCycleEntry[] | undefined;
    if (cycles.length > 0) {
      const byNum = new Map((ex.cycles ?? []).map((c) => [c.cycle_number, c]));
      exerciseCycles = cycles.map((def) => {
        const found = byNum.get(def.cycleNumber);
        if (found) {
          return {
            cycleNumber: def.cycleNumber,
            cycleLabel: found.cycle_label ?? def.label,
            sets: Math.max(0, Math.trunc(found.sets)),
            repsPerSet: Math.max(0, Math.trunc(found.reps)),
            loadKg: normalizeLoadKg(found.load_kg),
          };
        }
        return {
          cycleNumber: def.cycleNumber,
          cycleLabel: def.label,
          sets: def.defaultSets ?? baseSets,
          repsPerSet: def.defaultReps ?? baseReps,
          loadKg: baseLoad,
        };
      });
    }

    return {
      sequenceOrder: ex.sequence || idx + 1,
      exerciseName: ex.name,
      equipment: ex.equipment ?? null,
      exerciseType: normalizedType,
      muscleGroup: mappedMuscle,
      includeInVolume: ignoreWarmup ? isPrincipal : true,
      sets: baseSets,
      repsPerSet: baseReps,
      loadKg: baseLoad,
      notes: ex.notes ?? null,
      ...(exerciseCycles ? { cycles: exerciseCycles } : {}),
    };
  });

  return { exercises, cycles };
}
