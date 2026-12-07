import {
  DEFAULT_MAPPINGS,
  MUSCLE_GROUPS,
  type ExerciseType,
  type MappingRule,
  type MuscleGroup,
} from './constants';

export function matchMuscleGroup(
  name = '',
  equipment: string | null | undefined = '',
  aiSuggestion: string | null | undefined = '',
  mappings: readonly MappingRule[] = DEFAULT_MAPPINGS,
): MuscleGroup {
  const haystack = `${name} ${equipment ?? ''}`.toUpperCase();

  for (const rule of mappings) {
    const keyword = rule.exerciseKeyword.trim().toUpperCase();
    if (keyword && haystack.includes(keyword)) {
      return rule.muscleGroup;
    }
  }

  if (
    aiSuggestion &&
    (MUSCLE_GROUPS as readonly string[]).includes(aiSuggestion)
  ) {
    return aiSuggestion as MuscleGroup;
  }

  return 'Quadríceps';
}

export function normalizeExerciseType(type = ''): ExerciseType {
  const normalized = type.toLowerCase();
  if (normalized.includes('desaq') || normalized.includes('along')) {
    return 'Desaquecimento';
  }
  if (normalized.includes('aquec')) return 'Aquecimento';
  if (normalized.includes('cárd') || normalized.includes('card')) return 'Cárdio';
  return 'Principal';
}
