import { describe, expect, it } from 'vitest';
import {
  buildDashboardSummaryText,
  calculateExerciseLineVolume,
  calculateWorkoutMetrics,
  formatDatePtBr,
  formatNumberPtBr,
} from '../src/metrics';

describe('calculateWorkoutMetrics', () => {
  it('calcula séries, repetições e tonelagem apenas dos exercícios incluídos no volume', () => {
    const metrics = calculateWorkoutMetrics([
      {
        muscleGroup: 'Cárdio / Mobilidade',
        includeInVolume: false,
        sets: 2,
        repsPerSet: 10,
        loadKg: 50,
      },
      {
        muscleGroup: 'Dorsais',
        includeInVolume: true,
        sets: 3,
        repsPerSet: 12,
        loadKg: 25,
      },
      {
        muscleGroup: 'Peitoral',
        includeInVolume: true,
        sets: 4,
        repsPerSet: 10,
        loadKg: 14,
      },
      {
        muscleGroup: 'Core / Abdômen',
        includeInVolume: true,
        sets: 3,
        repsPerSet: 15,
        loadKg: null,
      },
    ]);

    expect(metrics.totalSets).toBe(10);
    expect(metrics.totalReps).toBe(36 + 40 + 45);
    expect(metrics.totalTonnage).toBe(36 * 25 + 40 * 14);
    expect(metrics.countedExercises).toBe(3);

    expect(metrics.muscleGroups[0]).toEqual({
      muscleGroup: 'Peitoral',
      sets: 4,
      reps: 40,
      tonnage: 560,
      exercises: 1,
      percentageOfSets: 40,
    });
    expect(metrics.muscleGroups[1].muscleGroup).toBe('Core / Abdômen');
    expect(metrics.muscleGroups[1].tonnage).toBe(0);
    expect(metrics.muscleGroups[2].muscleGroup).toBe('Dorsais');
  });

  it('trata carga ausente, nula ou zero com tonelagem 0', () => {
    expect(calculateExerciseLineVolume(3, 12, null)).toEqual({
      totalReps: 36,
      tonnageKg: 0,
    });
    expect(calculateExerciseLineVolume(3, 12, 0)).toEqual({
      totalReps: 36,
      tonnageKg: 0,
    });
    expect(calculateExerciseLineVolume(3, 12, '')).toEqual({
      totalReps: 36,
      tonnageKg: 0,
    });
  });

  it('retorna zeros sem divisão por zero quando todos os exercícios estão excluídos', () => {
    const metrics = calculateWorkoutMetrics([
      {
        muscleGroup: 'Quadríceps',
        includeInVolume: false,
        sets: 3,
        repsPerSet: 12,
        loadKg: 40,
      },
    ]);

    expect(metrics).toEqual({
      totalSets: 0,
      totalReps: 0,
      totalTonnage: 0,
      countedExercises: 0,
      muscleGroups: [],
    });
  });

  it('formata datas/números pt-BR e gera resumo textual idêntico aos totais', () => {
    expect(formatDatePtBr('2026-12-07')).toBe('07/12/2026');
    expect(formatNumberPtBr(1460)).toBe('1.460');

    const metrics = calculateWorkoutMetrics([
      {
        muscleGroup: 'Dorsais',
        includeInVolume: true,
        sets: 3,
        repsPerSet: 12,
        loadKg: 25,
      },
    ]);

    const summary = buildDashboardSummaryText({
      studentName: 'SUELI MENEZES PAIE',
      studentCode: '14098',
      splitLabel: 'Parcela C',
      workoutDate: '2026-12-07',
      cycleReference: 'Ciclo 5 (3x12)',
      metrics,
    });

    expect(summary).toContain('SUELI MENEZES PAIE (#14098)');
    expect(summary).toContain('Data: 07/12/2026 | Ciclo 5 (3x12)');
    expect(summary).toContain('Total de Séries: 3');
    expect(summary).toContain('Total de Repetições: 36');
    expect(summary).toContain('Tonelagem Total: 900 kg');
    expect(summary).toContain('- Dorsais: 3 séries | 36 reps | 900 kg');
  });

  it('acumula volume determinístico de todos os ciclos incluídos e responde à exclusão de ciclo', () => {
    const cycles = [
      { cycleNumber: 1, label: 'Ciclo 1 (3x8)', includeInVolume: true },
      { cycleNumber: 2, label: 'Ciclo 2 (3x10)', includeInVolume: true },
      { cycleNumber: 3, label: 'Ciclo 3 (4x12)', includeInVolume: false },
    ];

    const metrics = calculateWorkoutMetrics(
      [
        {
          muscleGroup: 'Dorsais',
          includeInVolume: true,
          sets: 3,
          repsPerSet: 10,
          loadKg: 25,
          cycles: [
            { cycleNumber: 1, sets: 3, repsPerSet: 8, loadKg: 20 },
            { cycleNumber: 2, sets: 3, repsPerSet: 10, loadKg: 25 },
            { cycleNumber: 3, sets: 4, repsPerSet: 12, loadKg: 30 },
          ],
        },
      ],
      cycles,
    );

    expect(metrics.totalSets).toBe(6);
    expect(metrics.totalReps).toBe(24 + 30);
    expect(metrics.totalTonnage).toBe(24 * 20 + 30 * 25);
    expect(metrics.cycleCount).toBe(2);
    expect(metrics.cycleSummaries).toHaveLength(3);
  });
});
