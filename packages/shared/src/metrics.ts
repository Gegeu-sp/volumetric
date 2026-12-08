import type { MuscleGroup } from './constants';
import type { ExerciseCycleEntry, WorkoutCycleDefinition } from './schemas';

export interface CalculableExercise {
  muscleGroup: MuscleGroup | string;
  includeInVolume: boolean;
  sets: number;
  repsPerSet: number;
  loadKg?: number | null;
  cycles?: readonly ExerciseCycleEntry[];
}

export interface MuscleGroupMetric {
  muscleGroup: MuscleGroup;
  sets: number;
  reps: number;
  tonnage: number;
  exercises: number;
  percentageOfSets: number;
}

export interface CycleSummaryMetric {
  cycleNumber: number;
  label: string;
  includeInVolume: boolean;
  totalSets: number;
  totalReps: number;
  totalTonnage: number;
  muscleGroups: MuscleGroupMetric[];
}

export interface WorkoutMetrics {
  totalSets: number;
  totalReps: number;
  totalTonnage: number;
  countedExercises: number;
  muscleGroups: MuscleGroupMetric[];
  cycleCount?: number;
  cycleSummaries?: CycleSummaryMetric[];
}

export function normalizeLoadKg(loadKg: number | string | null | undefined): number | null {
  if (loadKg === null || loadKg === undefined || loadKg === '') return null;
  const numeric = Number(loadKg);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return Math.round(numeric * 100) / 100;
}

export function calculateExerciseLineVolume(
  sets: number,
  repsPerSet: number,
  loadKg: number | string | null | undefined,
): { totalReps: number; tonnageKg: number } {
  const safeSets = Math.max(0, Math.trunc(Number(sets) || 0));
  const safeReps = Math.max(0, Math.trunc(Number(repsPerSet) || 0));
  const normalizedLoad = normalizeLoadKg(loadKg);
  const totalReps = safeSets * safeReps;
  const tonnageKg =
    normalizedLoad !== null ? Math.round(totalReps * normalizedLoad * 100) / 100 : 0;
  return { totalReps, tonnageKg };
}

export function calculateExerciseTotalVolume(
  ex: Pick<CalculableExercise, 'sets' | 'repsPerSet' | 'loadKg' | 'cycles'>,
  cycles?: readonly WorkoutCycleDefinition[],
): { totalSets: number; totalReps: number; tonnageKg: number } {
  if (ex.cycles && ex.cycles.length > 0) {
    const activeCycleNumbers =
      cycles && cycles.length > 0
        ? new Set(cycles.filter((c) => c.includeInVolume).map((c) => c.cycleNumber))
        : null;

    let totalSets = 0;
    let totalReps = 0;
    let tonnageKg = 0;

    for (const entry of ex.cycles) {
      if (activeCycleNumbers && !activeCycleNumbers.has(entry.cycleNumber)) continue;
      const safeSets = Math.max(0, Math.trunc(Number(entry.sets) || 0));
      const line = calculateExerciseLineVolume(safeSets, entry.repsPerSet, entry.loadKg);
      totalSets += safeSets;
      totalReps += line.totalReps;
      tonnageKg = Math.round((tonnageKg + line.tonnageKg) * 100) / 100;
    }

    return { totalSets, totalReps, tonnageKg };
  }

  const safeSets = Math.max(0, Math.trunc(Number(ex.sets) || 0));
  const line = calculateExerciseLineVolume(safeSets, ex.repsPerSet, ex.loadKg);
  return { totalSets: safeSets, totalReps: line.totalReps, tonnageKg: line.tonnageKg };
}

function finalizeMuscleGroupMetrics(
  byMuscle: Map<
    MuscleGroup,
    { muscleGroup: MuscleGroup; sets: number; reps: number; tonnage: number; exercises: number }
  >,
  totalSets: number,
): MuscleGroupMetric[] {
  return Array.from(byMuscle.values())
    .map((group) => ({
      ...group,
      percentageOfSets:
        totalSets > 0 ? Math.round((group.sets / totalSets) * 100) : 0,
    }))
    .sort(
      (a, b) =>
        b.sets - a.sets ||
        b.reps - a.reps ||
        a.muscleGroup.localeCompare(b.muscleGroup, 'pt-BR'),
    );
}

export function calculateWorkoutMetrics(
  exercises: readonly CalculableExercise[],
  cycles?: readonly WorkoutCycleDefinition[],
): WorkoutMetrics {
  const hasMultiCycleData = Boolean(
    (cycles && cycles.length > 0) || exercises.some((ex) => ex.cycles && ex.cycles.length > 0),
  );

  let totalSets = 0;
  let totalReps = 0;
  let totalTonnage = 0;
  let countedExercises = 0;

  const byMuscle = new Map<
    MuscleGroup,
    { muscleGroup: MuscleGroup; sets: number; reps: number; tonnage: number; exercises: number }
  >();

  for (const ex of exercises) {
    if (!ex.includeInVolume) continue;
    countedExercises += 1;

    const exVol = calculateExerciseTotalVolume(ex, cycles);
    totalSets += exVol.totalSets;
    totalReps += exVol.totalReps;
    totalTonnage = Math.round((totalTonnage + exVol.tonnageKg) * 100) / 100;

    const mg = ex.muscleGroup as MuscleGroup;
    const current = byMuscle.get(mg) ?? {
      muscleGroup: mg,
      sets: 0,
      reps: 0,
      tonnage: 0,
      exercises: 0,
    };

    current.sets += exVol.totalSets;
    current.reps += exVol.totalReps;
    current.tonnage = Math.round((current.tonnage + exVol.tonnageKg) * 100) / 100;
    current.exercises += 1;
    byMuscle.set(mg, current);
  }

  const muscleGroups = finalizeMuscleGroupMetrics(byMuscle, totalSets);

  if (!hasMultiCycleData) {
    return {
      totalSets,
      totalReps,
      totalTonnage,
      countedExercises,
      muscleGroups,
    };
  }

  // Consolida definições de ciclo mantendo compatibilidade se algum exercício trouxer ciclos extras
  const cycleDefMap = new Map<number, WorkoutCycleDefinition>();
  for (const def of cycles ?? []) {
    cycleDefMap.set(def.cycleNumber, def);
  }
  for (const ex of exercises) {
    for (const entry of ex.cycles ?? []) {
      if (!cycleDefMap.has(entry.cycleNumber)) {
        cycleDefMap.set(entry.cycleNumber, {
          cycleNumber: entry.cycleNumber,
          label: entry.cycleLabel?.trim() || `Ciclo ${entry.cycleNumber}`,
          includeInVolume: true,
        });
      }
    }
  }

  const sortedDefs = Array.from(cycleDefMap.values()).sort(
    (a, b) => a.cycleNumber - b.cycleNumber,
  );

  const cycleSummaries: CycleSummaryMetric[] = sortedDefs.map((def) => {
    let cSets = 0;
    let cReps = 0;
    let cTonnage = 0;
    const cMuscleMap = new Map<
      MuscleGroup,
      { muscleGroup: MuscleGroup; sets: number; reps: number; tonnage: number; exercises: number }
    >();

    for (const ex of exercises) {
      if (!ex.includeInVolume) continue;
      const entry = ex.cycles?.find((c) => c.cycleNumber === def.cycleNumber);
      if (!entry) continue;

      const safeSets = Math.max(0, Math.trunc(Number(entry.sets) || 0));
      const line = calculateExerciseLineVolume(safeSets, entry.repsPerSet, entry.loadKg);
      cSets += safeSets;
      cReps += line.totalReps;
      cTonnage = Math.round((cTonnage + line.tonnageKg) * 100) / 100;

      const mg = ex.muscleGroup as MuscleGroup;
      const cur = cMuscleMap.get(mg) ?? {
        muscleGroup: mg,
        sets: 0,
        reps: 0,
        tonnage: 0,
        exercises: 0,
      };
      cur.sets += safeSets;
      cur.reps += line.totalReps;
      cur.tonnage = Math.round((cur.tonnage + line.tonnageKg) * 100) / 100;
      cur.exercises += 1;
      cMuscleMap.set(mg, cur);
    }

    return {
      cycleNumber: def.cycleNumber,
      label: def.label,
      includeInVolume: def.includeInVolume,
      totalSets: cSets,
      totalReps: cReps,
      totalTonnage: cTonnage,
      muscleGroups: finalizeMuscleGroupMetrics(cMuscleMap, cSets),
    };
  });

  const activeCyclesCount = sortedDefs.filter((c) => c.includeInVolume).length;

  return {
    totalSets,
    totalReps,
    totalTonnage,
    countedExercises,
    muscleGroups,
    cycleCount: activeCyclesCount > 0 ? activeCyclesCount : sortedDefs.length,
    cycleSummaries,
  };
}

export function formatNumberPtBr(val: number | null | undefined): string {
  return Number(val || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

export function formatDatePtBr(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function buildDashboardSummaryText(params: {
  studentName: string;
  studentCode: string;
  splitLabel: string;
  workoutDate: string;
  cycleReference?: string | null;
  metrics: WorkoutMetrics;
}): string {
  const { studentName, studentCode, splitLabel, workoutDate, cycleReference, metrics } = params;
  const cyclePart = cycleReference ? ` | ${cycleReference}` : '';

  const lines = [
    `RELATÓRIO DE VOLUME — ${studentName} (#${studentCode})`,
    `Treino: ${splitLabel} | Data: ${formatDatePtBr(workoutDate)}${cyclePart}`,
    `----------------------------------------`,
    `Total de Séries: ${metrics.totalSets}`,
    `Total de Repetições: ${metrics.totalReps}`,
    `Tonelagem Total: ${formatNumberPtBr(metrics.totalTonnage)} kg`,
    ``,
    `VOLUME POR SEGMENTO MUSCULAR:`,
    ...metrics.muscleGroups.map(
      (g) =>
        `- ${g.muscleGroup}: ${g.sets} séries | ${g.reps} reps | ${formatNumberPtBr(g.tonnage)} kg`,
    ),
    ...(metrics.cycleSummaries && metrics.cycleSummaries.length > 1
      ? [
          ``,
          `DISTRIBUIÇÃO POR CICLO:`,
          ...metrics.cycleSummaries
            .filter((c) => c.includeInVolume)
            .map(
              (c) =>
                `- ${c.label}: ${c.totalSets} séries | ${c.totalReps} reps | ${formatNumberPtBr(c.totalTonnage)} kg`,
            ),
        ]
      : []),
  ];

  return lines.join('\n');
}
