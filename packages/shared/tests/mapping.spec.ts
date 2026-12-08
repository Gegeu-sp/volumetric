import { describe, expect, it } from 'vitest';
import { matchMuscleGroup, normalizeExerciseType } from '../src/mapping';

describe('matchMuscleGroup', () => {
  it('prioriza dicionário personalizado case-insensitive sobre sugestão da IA', () => {
    const result = matchMuscleGroup(
      'Remada Baixa Neutra',
      'Cabo',
      'Peitoral',
      [{ exerciseKeyword: 'remada', muscleGroup: 'Dorsais' }],
    );

    expect(result).toBe('Dorsais');
  });

  it('faz correspondência também sobre o campo equipamento e sem acentos para exercícios de panturrilha/tríceps', () => {
    const result = matchMuscleGroup('Cadeira Isolada', 'Leg Extension', 'Glúteos');
    expect(result).toBe('Quadríceps');
    expect(matchMuscleGroup('FLEXAO PLANTAR PANTURRILHA', 'CALF EXTENSION', 'Ombros')).toBe('Panturrilhas');
    expect(matchMuscleGroup('EXTENSÃO DOS COTOVELOS', 'TRÍCEPS PUSH DOWN', 'Ombros')).toBe('Tríceps');
    expect(matchMuscleGroup('ABDUÇÃO DO QUADRIL', 'OUTER THIGH ABDUCTOR', 'Quadríceps')).toBe('Adutores / Abdutores');
  });

  it('recorre à sugestão da IA apenas quando válida e sem regra no dicionário', () => {
    const result = matchMuscleGroup('Exercício Novo', 'Barra', 'Tríceps', []);
    expect(result).toBe('Tríceps');
  });

  it('aplica fallback canônico Quadríceps quando não há regra nem sugestão válida', () => {
    const result = matchMuscleGroup('Movimento Desconhecido', '', 'OutroGrupo', []);
    expect(result).toBe('Quadríceps');
  });
});

describe('normalizeExerciseType', () => {
  it('normaliza variações textuais para os 4 tipos canônicos', () => {
    expect(normalizeExerciseType('Aquecimento Geral')).toBe('Aquecimento');
    expect(normalizeExerciseType('Cárdio')).toBe('Cárdio');
    expect(normalizeExerciseType('Alongamento / Desaquecimento')).toBe('Desaquecimento');
    expect(normalizeExerciseType('Principal')).toBe('Principal');
  });
});
