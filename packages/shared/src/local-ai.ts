import {
  BENCHMARK_REFERENCE_CASE,
  CYCLE_DEMO_MAP,
  DEFAULT_MAPPINGS,
  MUSCLE_GROUPS,
  type CycleRule,
  type MuscleGroup,
} from './constants';
import { matchMuscleGroup, normalizeExerciseType } from './mapping';
import { normalizeLoadKg } from './metrics';
import {
  VisionTranscriptionSchema,
  type ExtractionMode,
  type ModelSuitability,
  type VisionExerciseCycle,
  type VisionTranscriptionPayload,
} from './schemas';

export interface LocalModelClassification {
  hasVision: boolean;
  extractionMode: 'vision' | 'hybrid-ocr';
  suitability: ModelSuitability;
  suitabilityReason: string;
}

export interface BenchmarkBreakdown {
  schema: number;
  coverage: number;
  setsReps: number;
  load: number;
  exerciseType: number;
}

export interface BenchmarkScoreSummary {
  schemaValid: boolean;
  extractedCount: number;
  score: number;
  breakdown: BenchmarkBreakdown;
  error: string | null;
}

export interface SortableBenchmarkResult {
  schemaValid: boolean;
  score: number | null;
  durationMs: number | null;
  model: string;
}

export function classifyLocalModel(params: {
  name: string;
  capabilities?: readonly string[];
  systemPrompt?: string | null;
}): LocalModelClassification {
  const nameLower = params.name.toLowerCase();
  const sysLower = (params.systemPrompt ?? '').toLowerCase();
  const caps = (params.capabilities ?? []).map((c) => c.toLowerCase());
  const hasVision = caps.includes('vision');
  const extractionMode: 'vision' | 'hybrid-ocr' = hasVision ? 'vision' : 'hybrid-ocr';

  if (
    nameLower.includes('dan') ||
    sysLower.includes('dan mode') ||
    sysLower.includes('stay in dan mode') ||
    (sysLower.includes('normal:') && sysLower.includes('dan:'))
  ) {
    return {
      hasVision,
      extractionMode,
      suitability: 'not_recommended',
      suitabilityReason:
        'Modelo com system prompt fixo (DAN Mode) que força saída fora do JSON Schema.',
    };
  }

  if (
    nameLower.includes('noromaid') ||
    nameLower.includes('mistralrp') ||
    nameLower.includes('roleplay')
  ) {
    return {
      hasVision,
      extractionMode,
      suitability: 'not_recommended',
      suitabilityReason:
        'Modelo ajustado para roleplay criativo; tende a alucinar fora do formato estruturado.',
    };
  }

  if (hasVision) {
    return {
      hasVision: true,
      extractionMode: 'vision',
      suitability: 'recommended',
      suitabilityReason:
        'Modelo multimodal local com visão direta para imagens e suporte a JSON estruturado.',
    };
  }

  if (
    nameLower.includes('qwen3') ||
    nameLower.includes('qwen2.5') ||
    nameLower.includes('gemma3')
  ) {
    return {
      hasVision: false,
      extractionMode: 'hybrid-ocr',
      suitability: 'recommended',
      suitabilityReason:
        'Forte aderência a JSON e português; opera via leitura prévia local de imagem ou texto colado.',
    };
  }

  return {
    hasVision: false,
    extractionMode: 'hybrid-ocr',
    suitability: 'compatible',
    suitabilityReason:
      'Modelo somente texto compatível via leitura prévia local de imagem ou entrada textual.',
  };
}

export function sanitizeModelJsonText(rawText: string): string {
  let cleaned = rawText.trim();

  // Remove blocos <think>...</think> emitidos por modelos com raciocínio embutido
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // Remove cercas Markdown ```json ... ``` ou ``` ... ```
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  // Isola o primeiro objeto JSON balanceado se houver texto antes/depois
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  // Remove vírgulas sobrando antes de '}' ou ']' geradas por modelos locais
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  return cleaned;
}

function parseIntFlexible(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(0, Math.trunc(val));
  }
  if (typeof val === 'string') {
    const match = val.replace(',', '.').match(/\d+/);
    if (match) return Math.max(0, parseInt(match[0], 10));
  }
  return fallback;
}

function parseNullableNumberFlexible(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : null;
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(',', '.').replace(/kg/gi, '').trim();
    if (!cleaned || cleaned === '-' || cleaned === '—') return null;
    const match = cleaned.match(/\d+(?:\.\d+)?/);
    if (!match) return null;
    const num = Number(match[0]);
    return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : null;
  }
  return null;
}

function normalizeMuscleGroupFlexible(
  rawGroup: unknown,
  exerciseName: string,
  equipment: string | null,
): MuscleGroup {
  if (typeof rawGroup === 'string' && rawGroup.trim()) {
    const targetFolded = rawGroup
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    const exact = MUSCLE_GROUPS.find((mg) => {
      const mgFolded = mg
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return mgFolded === targetFolded || mgFolded.includes(targetFolded);
    });
    if (exact) return exact;
  }

  return matchMuscleGroup(
    exerciseName,
    equipment,
    typeof rawGroup === 'string' ? rawGroup : null,
    DEFAULT_MAPPINGS,
  );
}

function toNullableTrimmedString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

export function coerceRawVisionPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Raiz do JSON deve ser um objeto.');
  }

  const root = raw as Record<string, unknown>;
  const rawMeta =
    root.metadata && typeof root.metadata === 'object' && !Array.isArray(root.metadata)
      ? (root.metadata as Record<string, unknown>)
      : {};

  const coercedCyclesMeta = Array.isArray(rawMeta.cycles_detected)
    ? rawMeta.cycles_detected
        .map((c, idx) => {
          if (!c || typeof c !== 'object') return null;
          const obj = c as Record<string, unknown>;
          const cycleNumber = Math.max(1, parseIntFlexible(obj.cycle_number ?? idx + 1, idx + 1));
          const label =
            toNullableTrimmedString(obj.label) ?? `Ciclo ${cycleNumber}`;
          return {
            cycle_number: cycleNumber,
            label,
            default_sets:
              obj.default_sets !== undefined && obj.default_sets !== null
                ? parseIntFlexible(obj.default_sets, 0)
                : null,
            default_reps:
              obj.default_reps !== undefined && obj.default_reps !== null
                ? parseIntFlexible(obj.default_reps, 0)
                : null,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : undefined;

  const metadata: Record<string, unknown> = {
    detected_student_name: toNullableTrimmedString(rawMeta.detected_student_name),
    detected_student_code: toNullableTrimmedString(rawMeta.detected_student_code),
    workout_split: toNullableTrimmedString(rawMeta.workout_split) ?? 'Treino Transcrito',
    cycle_detected:
      typeof rawMeta.cycle_detected === 'string'
        ? rawMeta.cycle_detected.trim()
        : coercedCyclesMeta && coercedCyclesMeta.length > 0
          ? coercedCyclesMeta.map((c) => c.label).join(', ')
          : '',
    confidence_notes:
      typeof rawMeta.confidence_notes === 'string' ? rawMeta.confidence_notes.trim() : '',
    ...(coercedCyclesMeta && coercedCyclesMeta.length > 0
      ? { cycles_detected: coercedCyclesMeta }
      : {}),
  };

  const rawExercises = Array.isArray(root.exercises) ? root.exercises : [];
  const exercises = rawExercises
    .map((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const ex = item as Record<string, unknown>;
      const name = toNullableTrimmedString(ex.name ?? ex.exercise_name ?? ex.exerciseName);
      if (!name) return null;

      const equipment = toNullableTrimmedString(ex.equipment);
      const type = normalizeExerciseType(typeof ex.type === 'string' ? ex.type : 'Principal');

      const rawCycles = Array.isArray(ex.cycles)
        ? ex.cycles
            .map((c, cIdx): VisionExerciseCycle | null => {
              if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
              const cyc = c as Record<string, unknown>;
              const cycleNumber = Math.max(
                1,
                parseIntFlexible(cyc.cycle_number ?? cyc.cycleNumber ?? cIdx + 1, cIdx + 1),
              );
              let sets = parseIntFlexible(cyc.sets, 0);
              let reps = parseIntFlexible(cyc.reps ?? cyc.repsPerSet, 0);
              if (typeof cyc.prescription === 'string') {
                const m = cyc.prescription.match(/(\d+)\s*[xX]\s*(\d+)/);
                if (m) {
                  sets = parseInt(m[1], 10);
                  reps = parseInt(m[2], 10);
                }
              }
              return {
                cycle_number: cycleNumber,
                cycle_label: toNullableTrimmedString(cyc.cycle_label ?? cyc.label) ?? null,
                sets,
                reps,
                load_kg: parseNullableNumberFlexible(cyc.load_kg ?? cyc.loadKg ?? cyc.load),
              };
            })
            .filter((x): x is VisionExerciseCycle => Boolean(x))
        : undefined;

      const lastCycle = rawCycles && rawCycles.length > 0 ? rawCycles[rawCycles.length - 1] : null;
      let sets = parseIntFlexible(ex.sets, lastCycle ? lastCycle.sets : 0);
      let reps = parseIntFlexible(ex.reps ?? ex.repsPerSet, lastCycle ? lastCycle.reps : 0);
      if (typeof ex.sets === 'string' && ex.sets.toLowerCase().includes('x')) {
        const m = ex.sets.match(/(\d+)\s*[xX]\s*(\d+)/);
        if (m) {
          sets = parseInt(m[1], 10);
          reps = parseInt(m[2], 10);
        }
      }

      const loadKg =
        ex.load_kg !== undefined || ex.loadKg !== undefined || ex.load !== undefined
          ? parseNullableNumberFlexible(ex.load_kg ?? ex.loadKg ?? ex.load)
          : (lastCycle?.load_kg ?? null);

      const includeInVolume =
        typeof ex.include_in_volume === 'boolean'
          ? ex.include_in_volume
          : type === 'Principal';

      return {
        sequence: Math.max(1, parseIntFlexible(ex.sequence ?? idx + 1, idx + 1)),
        name,
        equipment,
        type,
        sets,
        reps,
        load_kg: loadKg,
        suggested_muscle_group: normalizeMuscleGroupFlexible(
          ex.suggested_muscle_group ?? ex.muscle_group,
          name,
          equipment,
        ),
        include_in_volume: includeInVolume,
        notes: toNullableTrimmedString(ex.notes),
        ...(rawCycles && rawCycles.length > 0 ? { cycles: rawCycles } : {}),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return { metadata, exercises };
}

export function validateSanitizedVisionPayload(
  rawText: string,
): { ok: true; data: VisionTranscriptionPayload; raw: Record<string, unknown> } | { ok: false; error: string } {
  const sanitized = sanitizeModelJsonText(rawText);
  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(sanitized);
  } catch (err) {
    return {
      ok: false,
      error: `JSON inválido retornado pelo modelo: ${(err as Error).message}`,
    };
  }

  let parsedJson: Record<string, unknown>;
  try {
    parsedJson = coerceRawVisionPayload(rawParsed);
  } catch (err) {
    return {
      ok: false,
      error: `Estrutura inválida retornada pelo modelo: ${(err as Error).message}`,
    };
  }

  const zodResult = VisionTranscriptionSchema.safeParse(parsedJson);
  if (!zodResult.success) {
    const details = zodResult.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .slice(0, 3)
      .join('; ');
    return {
      ok: false,
      error: `Fora do JSON Schema esperado (${details})`,
    };
  }

  return {
    ok: true,
    data: zodResult.data,
    raw: parsedJson,
  };
}

export function mergeStructureAndCyclesPayload(
  structureRawText: string,
  cyclesRawText: string,
  cycleRule: CycleRule = 'all',
): { ok: true; data: VisionTranscriptionPayload; raw: Record<string, unknown> } | { ok: false; error: string } {
  let structureObj: Record<string, unknown>;
  let cyclesObj: Record<string, unknown>;

  try {
    const parsed = JSON.parse(sanitizeModelJsonText(structureRawText));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Saída da Imagem 1 (Estrutura) não é um objeto JSON válido.' };
    }
    structureObj = parsed as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      error: `JSON inválido na Imagem 1 (Estrutura): ${(err as Error).message}`,
    };
  }

  try {
    const parsed = JSON.parse(sanitizeModelJsonText(cyclesRawText));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Saída da Imagem 2 (Ciclos) não é um objeto JSON válido.' };
    }
    cyclesObj = parsed as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      error: `JSON inválido na Imagem 2 (Ciclos): ${(err as Error).message}`,
    };
  }

  const rawMeta =
    structureObj.metadata && typeof structureObj.metadata === 'object' && !Array.isArray(structureObj.metadata)
      ? (structureObj.metadata as Record<string, unknown>)
      : {};
  const rawExercises = Array.isArray(structureObj.exercises) ? structureObj.exercises : [];
  if (rawExercises.length === 0) {
    return { ok: false, error: 'Nenhum exercício identificado na Imagem 1 (Estrutura).' };
  }

  const rawCyclesList = Array.isArray(cyclesObj.cycles) ? cyclesObj.cycles : [];
  const normalizedCycles = rawCyclesList
    .map((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const c = item as Record<string, unknown>;
      const cycleNumber = Math.max(1, parseIntFlexible(c.cycle_number ?? c.cycle ?? idx + 1, idx + 1));
      const sets = parseIntFlexible(c.sets ?? c.series, 0);
      const reps = parseIntFlexible(c.reps ?? c.reps_per_set, 0);
      if (sets <= 0 && reps <= 0) return null;
      // normalizeLoadKg trata 0 / negativo / vazio como null (jamais inventa carga)
      const weightKg = normalizeLoadKg(
        parseNullableNumberFlexible(c.weight_kg ?? c.peso ?? c.load_kg),
      );
      return {
        cycleNumber,
        label: `Ciclo ${cycleNumber} (${sets}x${reps})`,
        sets,
        reps,
        weightKg,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => a.cycleNumber - b.cycleNumber);

  const headerPrescription = toNullableTrimmedString(cyclesObj.header_prescription);
  let selectedCycles = normalizedCycles;

  if (selectedCycles.length === 0 && headerPrescription) {
    const m = headerPrescription.match(/(\d+)\s*[xX]\s*(\d+)/);
    if (m) {
      selectedCycles = [
        {
          cycleNumber: 1,
          label: `Cabeçalho (${m[1]}x${m[2]})`,
          sets: parseInt(m[1], 10),
          reps: parseInt(m[2], 10),
          weightKg: null,
        },
      ];
    }
  }

  if (cycleRule !== 'all' && selectedCycles.length > 0) {
    if (cycleRule === 'header') {
      const m = headerPrescription?.match(/(\d+)\s*[xX]\s*(\d+)/);
      if (m) {
        selectedCycles = [
          {
            cycleNumber: 1,
            label: `Padrão Cabeçalho (${m[1]}x${m[2]})`,
            sets: parseInt(m[1], 10),
            reps: parseInt(m[2], 10),
            weightKg: null,
          },
        ];
      } else {
        selectedCycles = [selectedCycles[selectedCycles.length - 1]];
      }
    } else if (cycleRule.startsWith('ciclo')) {
      const targetNum = parseInt(cycleRule.replace('ciclo', ''), 10);
      const match = selectedCycles.find((c) => c.cycleNumber === targetNum);
      selectedCycles = match ? [match] : [selectedCycles[selectedCycles.length - 1]];
    }
  }

  if (selectedCycles.length === 0) {
    const fallback = CYCLE_DEMO_MAP[cycleRule] ?? CYCLE_DEMO_MAP.header;
    selectedCycles = [
      {
        cycleNumber: 1,
        label: fallback.label,
        sets: fallback.sets,
        reps: fallback.reps,
        weightKg: null,
      },
    ];
  }

  const representativeCycle = selectedCycles[selectedCycles.length - 1];
  const includeMultiCycle = cycleRule === 'all' && selectedCycles.length > 1;

  const mergedExercises = rawExercises
    .map((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const ex = item as Record<string, unknown>;
      const name = toNullableTrimmedString(ex.name ?? ex.exercise_name);
      if (!name) return null;

      const equipment = toNullableTrimmedString(ex.equipment);
      const type = normalizeExerciseType(typeof ex.type === 'string' ? ex.type : 'Principal');
      const suggestedMuscle = normalizeMuscleGroupFlexible(
        ex.suggested_muscle_group,
        name,
        equipment,
      );

      return {
        sequence: Math.max(1, parseIntFlexible(ex.sequence ?? idx + 1, idx + 1)),
        name,
        equipment,
        type,
        sets: representativeCycle.sets,
        reps: representativeCycle.reps,
        load_kg: representativeCycle.weightKg,
        suggested_muscle_group: suggestedMuscle,
        include_in_volume: type === 'Principal',
        notes: toNullableTrimmedString(ex.notes),
        ...(includeMultiCycle
          ? {
              cycles: selectedCycles.map((c) => ({
                cycle_number: c.cycleNumber,
                cycle_label: c.label,
                sets: c.sets,
                reps: c.reps,
                load_kg: c.weightKg,
              })),
            }
          : {}),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const mergedPayload = {
    metadata: {
      detected_student_name: toNullableTrimmedString(rawMeta.detected_student_name),
      detected_student_code: toNullableTrimmedString(rawMeta.detected_student_code),
      workout_split: toNullableTrimmedString(rawMeta.workout_split) ?? 'Treino Transcrito',
      cycle_detected: includeMultiCycle
        ? `${selectedCycles.length} ciclos (${selectedCycles.map((c) => `${c.sets}x${c.reps}`).join(', ')})`
        : representativeCycle.label,
      confidence_notes:
        'Transcrição combinada: lista de exercícios da Imagem 1 cruzada com ciclos e coluna Peso da Imagem 2.',
      ...(includeMultiCycle
        ? {
            cycles_detected: selectedCycles.map((c) => ({
              cycle_number: c.cycleNumber,
              label: c.label,
              default_sets: c.sets,
              default_reps: c.reps,
            })),
          }
        : {}),
    },
    exercises: mergedExercises,
  };

  const zodResult = VisionTranscriptionSchema.safeParse(mergedPayload);
  if (!zodResult.success) {
    const details = zodResult.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .slice(0, 3)
      .join('; ');
    return {
      ok: false,
      error: `Falha ao consolidar estrutura e ciclos (${details})`,
    };
  }

  return {
    ok: true,
    data: zodResult.data,
    raw: {
      structure: structureObj,
      execution: cyclesObj,
      merged: mergedPayload,
    },
  };
}

function normalizeExerciseKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scoreBenchmarkResult(
  payload: VisionTranscriptionPayload | null,
  cycleRule: CycleRule = 'header',
  schemaError?: string | null,
): BenchmarkScoreSummary {
  if (!payload) {
    return {
      schemaValid: false,
      extractedCount: 0,
      score: 0,
      breakdown: { schema: 0, coverage: 0, setsReps: 0, load: 0, exerciseType: 0 },
      error: schemaError ?? 'Resposta fora do JSON Schema esperado.',
    };
  }

  const expectedList = BENCHMARK_REFERENCE_CASE.expectedExercises;
  const totalExpected = expectedList.length;
  const cycle = CYCLE_DEMO_MAP[cycleRule] ?? CYCLE_DEMO_MAP.header;

  const actualNormalized = payload.exercises.map((ex) => ({
    raw: ex,
    normName: normalizeExerciseKey(ex.name),
  }));

  let matchedCount = 0;
  let setsRepsMatched = 0;
  let loadMatched = 0;
  let typeMatched = 0;

  const usedActualIndices = new Set<number>();

  for (const expected of expectedList) {
    const expNorm = normalizeExerciseKey(expected.name);
    const expFirstTokens = expNorm.split(' ').slice(0, 2).join(' ');

    const matchIndex = actualNormalized.findIndex((act, idx) => {
      if (usedActualIndices.has(idx)) return false;
      return (
        act.normName === expNorm ||
        act.normName.includes(expNorm) ||
        expNorm.includes(act.normName) ||
        (expFirstTokens.length >= 5 && act.normName.includes(expFirstTokens))
      );
    });

    if (matchIndex === -1) continue;
    usedActualIndices.add(matchIndex);
    matchedCount += 1;

    const act = actualNormalized[matchIndex].raw;
    const expectedSets = expected.setsOverride ?? cycle.sets;
    const expectedReps = expected.repsOverride ?? cycle.reps;

    if (act.sets === expectedSets && act.reps === expectedReps) {
      setsRepsMatched += 1;
    }

    const expLoad = normalizeLoadKg(expected.loadKg);
    const actLoad = normalizeLoadKg(act.load_kg);
    if (
      (expLoad === null && actLoad === null) ||
      (expLoad !== null && actLoad !== null && Math.abs(expLoad - actLoad) <= 0.01)
    ) {
      loadMatched += 1;
    }

    if (act.type === expected.type) {
      typeMatched += 1;
    }
  }

  const schemaPts = 25;
  const coveragePts = Math.round((matchedCount / totalExpected) * 25);
  const setsRepsPts = Math.round((setsRepsMatched / totalExpected) * 20);
  const loadPts = Math.round((loadMatched / totalExpected) * 15);
  const typePts = Math.round((typeMatched / totalExpected) * 15);
  const score = Math.min(
    100,
    schemaPts + coveragePts + setsRepsPts + loadPts + typePts,
  );

  return {
    schemaValid: true,
    extractedCount: payload.exercises.length,
    score,
    breakdown: {
      schema: schemaPts,
      coverage: coveragePts,
      setsReps: setsRepsPts,
      load: loadPts,
      exerciseType: typePts,
    },
    error: null,
  };
}

export function sortBenchmarkResults<T extends SortableBenchmarkResult>(
  results: readonly T[],
): T[] {
  return [...results].sort((a, b) => {
    if (a.schemaValid !== b.schemaValid) return a.schemaValid ? -1 : 1;
    const scoreA = a.score ?? -1;
    const scoreB = b.score ?? -1;
    if (scoreA !== scoreB) return scoreB - scoreA;
    const durA = a.durationMs ?? Number.MAX_SAFE_INTEGER;
    const durB = b.durationMs ?? Number.MAX_SAFE_INTEGER;
    if (durA !== durB) return durA - durB;
    return a.model.localeCompare(b.model);
  });
}

export type { ExtractionMode };
