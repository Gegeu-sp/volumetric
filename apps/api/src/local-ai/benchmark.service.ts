import {
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  BENCHMARK_REFERENCE_CASE,
  matchMuscleGroup,
  normalizeExerciseType,
  normalizeLoadKg,
  scoreBenchmarkResult,
  sortBenchmarkResults,
  type BenchmarkBreakdown,
  type BenchmarkInputMode,
  type CycleRule,
  type DraftExerciseInput,
  type ExtractionMode,
  type StartBenchmarkInput,
} from '@volumetric/shared';
import { MappingsService } from '../mappings/mappings.service';
import { StorageService, type StoredImageBytes } from '../storage/storage.service';
import type { TranscriptionDraftDto } from '../transcriptions/transcriptions.service';
import { LocalAiService } from './local-ai.service';
import { OllamaClient } from './ollama.client';

export interface ModelBenchmarkResultDto {
  model: string;
  extractionMode: ExtractionMode;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'cancelled';
  durationMs: number | null;
  schemaValid: boolean;
  extractedCount: number;
  score: number | null;
  breakdown: BenchmarkBreakdown | null;
  error: string | null;
  draft: TranscriptionDraftDto | null;
}

export interface BenchmarkRunDto {
  runId: string;
  status: 'running' | 'completed' | 'cancelled';
  inputMode: BenchmarkInputMode;
  cycleRule: CycleRule;
  totalModels: number;
  completedModels: number;
  currentModel: string | null;
  startedAt: string;
  finishedAt: string | null;
  results: ModelBenchmarkResultDto[];
}

interface InternalBenchmarkState {
  run: BenchmarkRunDto;
  abortController: AbortController;
}

@Injectable()
export class BenchmarkService {
  private readonly runs = new Map<string, InternalBenchmarkState>();

  constructor(
    @Inject(LocalAiService) private readonly localAiService: LocalAiService,
    @Inject(OllamaClient) private readonly ollamaClient: OllamaClient,
    @Inject(StorageService) private readonly storageService: StorageService,
    @Inject(MappingsService) private readonly mappingsService: MappingsService,
  ) {}

  async startBenchmark(input: StartBenchmarkInput): Promise<BenchmarkRunDto> {
    const status = await this.ollamaClient.checkStatus();
    if (!status.available) {
      throw new ServiceUnavailableException({
        code: 'OLLAMA_UNAVAILABLE',
        message:
          status.error ??
          'Serviço Ollama local inacessível para iniciar o benchmark.',
      });
    }

    const prefs = await this.localAiService.getPreferences();
    const timeoutMs = input.timeoutMs ?? prefs.timeoutMs;
    const runId = randomUUID();
    const abortController = new AbortController();

    const initialResults: ModelBenchmarkResultDto[] = input.models.map((model) => ({
      model,
      extractionMode: 'hybrid-ocr',
      status: 'pending',
      durationMs: null,
      schemaValid: false,
      extractedCount: 0,
      score: input.inputMode === 'reference' ? 0 : null,
      breakdown: null,
      error: null,
      draft: null,
    }));

    const run: BenchmarkRunDto = {
      runId,
      status: 'running',
      inputMode: input.inputMode,
      cycleRule: input.cycleRule,
      totalModels: input.models.length,
      completedModels: 0,
      currentModel: input.models[0] ?? null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      results: initialResults,
    };

    const internal: InternalBenchmarkState = { run, abortController };
    this.runs.set(runId, internal);

    // Dispara fila estritamente sequencial em background sem bloquear a resposta HTTP 202
    void this.executeSequentialQueue(internal, input, timeoutMs);

    return this.snapshotRun(run);
  }

  getBenchmark(runId: string): BenchmarkRunDto {
    const state = this.runs.get(runId);
    if (!state) {
      throw new NotFoundException({
        code: 'BENCHMARK_NOT_FOUND',
        message: 'Execução de benchmark não encontrada.',
      });
    }
    return this.snapshotRun(state.run);
  }

  cancelBenchmark(runId: string): BenchmarkRunDto {
    const state = this.runs.get(runId);
    if (!state) {
      throw new NotFoundException({
        code: 'BENCHMARK_NOT_FOUND',
        message: 'Execução de benchmark não encontrada.',
      });
    }

    if (state.run.status === 'running') {
      state.abortController.abort();
      state.run.status = 'cancelled';
      state.run.currentModel = null;
      state.run.finishedAt = new Date().toISOString();
      state.run.results = state.run.results.map((r) =>
        r.status === 'pending' || r.status === 'running'
          ? { ...r, status: 'cancelled', error: 'Cancelado pelo usuário.' }
          : r,
      );
    }

    return this.snapshotRun(state.run);
  }

  private async executeSequentialQueue(
    state: InternalBenchmarkState,
    input: StartBenchmarkInput,
    timeoutMs: number,
  ): Promise<void> {
    let structureImage: StoredImageBytes | undefined;
    let executionImage: StoredImageBytes | undefined;

    try {
      if (input.inputMode === 'images') {
        [structureImage, executionImage] = await Promise.all([
          input.structureImageKey
            ? this.storageService.getObjectBytes(input.structureImageKey)
            : Promise.resolve(undefined),
          input.executionImageKey
            ? this.storageService.getObjectBytes(input.executionImageKey)
            : Promise.resolve(undefined),
        ]);
      }

      const dbMappings = await this.mappingsService.list();
      const rawStructureText =
        input.inputMode === 'reference'
          ? BENCHMARK_REFERENCE_CASE.rawStructureText
          : input.rawStructureText;
      const rawExecutionText =
        input.inputMode === 'reference'
          ? BENCHMARK_REFERENCE_CASE.rawExecutionText
          : input.rawExecutionText;

      for (let i = 0; i < state.run.results.length; i++) {
        if (state.abortController.signal.aborted) break;

        const target = state.run.results[i];
        state.run.currentModel = target.model;
        target.status = 'running';
        const started = Date.now();

        try {
          const outcome = await this.localAiService.transcribeWithLocalModel({
            model: target.model,
            cycleRule: input.cycleRule,
            structureImage,
            executionImage,
            rawStructureText,
            rawExecutionText,
            timeoutMs,
            keepAlive: 0,
            signal: state.abortController.signal,
          });

          const exercises: DraftExerciseInput[] = outcome.parsed.exercises.map(
            (ex, idx) => {
              const normalizedType = normalizeExerciseType(ex.type);
              const isPrincipal = normalizedType === 'Principal';
              return {
                sequenceOrder: ex.sequence || idx + 1,
                exerciseName: ex.name,
                equipment: ex.equipment ?? null,
                exerciseType: normalizedType,
                muscleGroup: matchMuscleGroup(
                  ex.name,
                  ex.equipment,
                  ex.suggested_muscle_group,
                  dbMappings,
                ),
                includeInVolume: input.ignoreWarmup ? isPrincipal : true,
                sets: Math.max(0, Math.trunc(ex.sets)),
                repsPerSet: Math.max(0, Math.trunc(ex.reps)),
                loadKg: normalizeLoadKg(ex.load_kg),
                notes: ex.notes ?? null,
              };
            },
          );

          const draft: TranscriptionDraftDto = {
            splitLabel: outcome.parsed.metadata.workout_split || 'Treino Transcrito',
            cycleReference: outcome.parsed.metadata.cycle_detected || '',
            fromAI: true,
            provider: 'local',
            model: target.model,
            extractionMode: outcome.extractionMode,
            durationMs: outcome.durationMs,
            exercises,
            rawAiResponse: {
              provider: 'local',
              model: target.model,
              extractionMode: outcome.extractionMode,
              durationMs: outcome.durationMs,
              rawOutput: outcome.raw,
            },
          };

          target.extractionMode = outcome.extractionMode;
          target.durationMs = outcome.durationMs;
          target.schemaValid = true;
          target.extractedCount = exercises.length;
          target.status = 'passed';
          target.draft = draft;

          if (input.inputMode === 'reference') {
            const scored = scoreBenchmarkResult(outcome.parsed, input.cycleRule);
            target.score = scored.score;
            target.breakdown = scored.breakdown;
          } else {
            target.score = null;
            target.breakdown = null;
          }
        } catch (err) {
          if (state.abortController.signal.aborted) {
            target.status = 'cancelled';
            target.error = 'Cancelado pelo usuário.';
            break;
          }
          target.durationMs = Date.now() - started;
          target.schemaValid = false;
          target.extractedCount = 0;
          target.status = 'failed';
          target.score = input.inputMode === 'reference' ? 0 : null;
          target.breakdown =
            input.inputMode === 'reference'
              ? { schema: 0, coverage: 0, setsReps: 0, load: 0, exerciseType: 0 }
              : null;
          target.error = extractErrorMessage(err);
        }

        state.run.completedModels += 1;
      }

      if (!state.abortController.signal.aborted) {
        state.run.status = 'completed';
        state.run.currentModel = null;
        state.run.finishedAt = new Date().toISOString();
      }
    } catch (err) {
      if (!state.abortController.signal.aborted) {
        state.run.status = 'completed';
        state.run.currentModel = null;
        state.run.finishedAt = new Date().toISOString();
        for (const r of state.run.results) {
          if (r.status === 'pending' || r.status === 'running') {
            r.status = 'failed';
            r.error = extractErrorMessage(err);
          }
        }
      }
    }
  }

  private snapshotRun(run: BenchmarkRunDto): BenchmarkRunDto {
    const finished = run.results.filter(
      (r) => r.status === 'passed' || r.status === 'failed',
    );
    const remaining = run.results.filter(
      (r) => r.status !== 'passed' && r.status !== 'failed',
    );
    return {
      ...run,
      results: [...sortBenchmarkResults(finished), ...remaining],
    };
  }
}

function extractErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'getResponse' in err) {
    const res = (err as { getResponse: () => unknown }).getResponse();
    if (typeof res === 'object' && res !== null && 'message' in res) {
      return String((res as { message: unknown }).message);
    }
  }
  return err instanceof Error ? err.message : 'Falha desconhecida no modelo.';
}
