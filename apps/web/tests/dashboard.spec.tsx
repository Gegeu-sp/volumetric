import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { calculateWorkoutMetrics } from '@volumetric/shared';
import type { WorkoutSessionDetail } from '../src/api/client';
import { Step4Dashboard } from '../src/steps/Step4Dashboard';

vi.mock('../src/components/MuscleVolumeChart', () => ({
  MuscleVolumeChart: ({ metric }: { metric: string }) => (
    <div data-testid="mock-chart" data-metric={metric} />
  ),
}));

describe('Step4Dashboard', () => {
  const exercises = [
    {
      id: 'ex-1',
      sequenceOrder: 1,
      exerciseName: 'AQUECIMENTO GERAL',
      equipment: 'COLCHONETE',
      exerciseType: 'Aquecimento' as const,
      muscleGroup: 'Cárdio / Mobilidade' as const,
      includeInVolume: false,
      sets: 2,
      repsPerSet: 10,
      loadKg: null,
      totalReps: 20,
      tonnageKg: 0,
    },
    {
      id: 'ex-2',
      sequenceOrder: 2,
      exerciseName: 'PUXADA',
      equipment: 'LAT PULL DOWN',
      exerciseType: 'Principal' as const,
      muscleGroup: 'Dorsais' as const,
      includeInVolume: true,
      sets: 3,
      repsPerSet: 12,
      loadKg: 25,
      totalReps: 36,
      tonnageKg: 900,
    },
  ];

  const metrics = calculateWorkoutMetrics(exercises);

  const session: WorkoutSessionDetail = {
    id: 'ses-1',
    studentId: 'stu-1',
    workoutDate: '2026-12-07',
    splitLabel: 'Parcela C',
    cycleReference: 'Ciclo 5 (3x12)',
    totalSets: metrics.totalSets,
    totalReps: metrics.totalReps,
    totalTonnage: metrics.totalTonnage,
    muscleGroupCount: metrics.muscleGroups.length,
    createdAt: new Date().toISOString(),
    student: {
      id: 'stu-1',
      studentCode: '14098',
      fullName: 'SUELI MENEZES PAIE',
      notes: null,
      sessionCount: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    structureImageUrl: null,
    executionImageUrl: null,
    exercises,
    metrics,
  };

  it('exibe os 4 KPIs, sinaliza exercício fora do volume, alterna métrica do gráfico e copia resumo idêntico (SC-002)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const onNotify = vi.fn();

    render(
      <Step4Dashboard
        session={session}
        loading={false}
        onStartNewWorkout={vi.fn()}
        onNotify={onNotify}
      />,
    );

    expect(screen.getByTestId('kpi-total-sets')).toHaveTextContent('3');
    expect(screen.getByTestId('kpi-total-reps')).toHaveTextContent('36');
    expect(screen.getByTestId('kpi-total-tonnage')).toHaveTextContent('900 kg');
    expect(screen.getByTestId('kpi-muscle-count')).toHaveTextContent('1');
    expect(screen.getByText('Fora do volume')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tonelagem' }));
    expect(screen.getByTestId('mock-chart')).toHaveAttribute('data-metric', 'tonnage');

    fireEvent.click(screen.getByText('Copiar Resumo'));
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0] as string;
    expect(copiedText).toContain('SUELI MENEZES PAIE (#14098)');
    expect(copiedText).toContain('Total de Séries: 3');
    expect(copiedText).toContain('Total de Repetições: 36');
    expect(copiedText).toContain('Tonelagem Total: 900 kg');
  });

  it('alterna entre acumulado de Todos os Ciclos e ciclo individual no Dashboard Multi-Ciclo', () => {
    const multiCycles = [
      { cycleNumber: 1, label: 'Ciclo 1 (3x8)', includeInVolume: true },
      { cycleNumber: 2, label: 'Ciclo 2 (3x10)', includeInVolume: true },
    ];
    const multiExercises = [
      {
        id: 'ex-mc-1',
        sequenceOrder: 1,
        exerciseName: 'PUXADA',
        equipment: 'LAT PULL DOWN',
        exerciseType: 'Principal' as const,
        muscleGroup: 'Dorsais' as const,
        includeInVolume: true,
        sets: 6,
        repsPerSet: 10,
        loadKg: 25,
        totalReps: 54,
        tonnageKg: 1230,
        cycles: [
          { cycleNumber: 1, cycleLabel: 'Ciclo 1 (3x8)', sets: 3, repsPerSet: 8, loadKg: 20 },
          { cycleNumber: 2, cycleLabel: 'Ciclo 2 (3x10)', sets: 3, repsPerSet: 10, loadKg: 25 },
        ],
      },
    ];
    const multiMetrics = calculateWorkoutMetrics(multiExercises, multiCycles);

    const multiSession: WorkoutSessionDetail = {
      ...session,
      cycles: multiCycles,
      cycleCount: 2,
      exercises: multiExercises,
      metrics: multiMetrics,
    };

    render(
      <Step4Dashboard
        session={multiSession}
        loading={false}
        onStartNewWorkout={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    expect(screen.getByTestId('kpi-total-sets')).toHaveTextContent('6');
    expect(screen.getByTestId('kpi-total-reps')).toHaveTextContent('54');
    expect(screen.getByTestId('kpi-total-tonnage')).toHaveTextContent('1.230 kg');

    fireEvent.click(screen.getByRole('button', { name: 'Ciclo 1 (3x8)' }));
    expect(screen.getByTestId('kpi-total-sets')).toHaveTextContent('3');
    expect(screen.getByTestId('kpi-total-reps')).toHaveTextContent('24');
    expect(screen.getByTestId('kpi-total-tonnage')).toHaveTextContent('480 kg');

    fireEvent.click(screen.getByRole('button', { name: 'Todos os Ciclos (Acumulado)' }));
    expect(screen.getByTestId('kpi-total-sets')).toHaveTextContent('6');
  });
});
