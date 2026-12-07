import type { MuscleGroup } from './constants';

export interface CalculableExercise {
  muscleGroup: MuscleGroup | string;
  includeInVolume: boolean;
  sets: number;
  repsPerSet: number;
  loadKg?: number | null;
}

export interface MuscleGroupMetric {
  muscleGroup: MuscleGroup;
  sets: number;
  reps: number;
  tonnage: number;
  exercises: number;
  percentageOfSets: number;
}

export interface WorkoutMetrics {
  totalSets: number;
  totalReps: number;
  totalTonnage: number;
  countedExercises: number;
  muscleGroups: MuscleGroupMetric[];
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

export function calculateWorkoutMetrics(
  exercises: readonly CalculableExercise[],
): WorkoutMetrics {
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

    const safeSets = Math.max(0, Math.trunc(Number(ex.sets) || 0));
    const { totalReps: exTotalReps, tonnageKg: exTonnage } = calculateExerciseLineVolume(
      safeSets,
      ex.repsPerSet,
      ex.loadKg,
    );

    totalSets += safeSets;
    totalReps += exTotalReps;
    totalTonnage = Math.round((totalTonnage + exTonnage) * 100) / 100;

    const mg = ex.muscleGroup as MuscleGroup;
    const current = byMuscle.get(mg) ?? {
      muscleGroup: mg,
      sets: 0,
      reps: 0,
      tonnage: 0,
      exercises: 0,
    };

    current.sets += safeSets;
    current.reps += exTotalReps;
    current.tonnage = Math.round((current.tonnage + exTonnage) * 100) / 100;
    current.exercises += 1;
    byMuscle.set(mg, current);
  }

  const muscleGroups: MuscleGroupMetric[] = Array.from(byMuscle.values())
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

  return {
    totalSets,
    totalReps,
    totalTonnage,
    countedExercises,
    muscleGroups,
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
  ];

  return lines.join('\n');
}
