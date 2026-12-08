import {
  DEFAULT_MAPPINGS,
  MUSCLE_GROUPS,
  type ExerciseType,
  type MappingRule,
  type MuscleGroup,
} from './constants';

function foldAccentsUpper(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function matchMuscleGroup(
  name = '',
  equipment: string | null | undefined = '',
  aiSuggestion: string | null | undefined = '',
  mappings: readonly MappingRule[] = DEFAULT_MAPPINGS,
): MuscleGroup {
  const haystack = foldAccentsUpper(`${name} ${equipment ?? ''}`);

  for (const rule of mappings) {
    const keyword = foldAccentsUpper(rule.exerciseKeyword);
    if (keyword && haystack.includes(keyword)) {
      return rule.muscleGroup;
    }
  }

  if (aiSuggestion) {
    const foldedSuggestion = foldAccentsUpper(aiSuggestion);
    const matchedCanonical = MUSCLE_GROUPS.find(
      (mg) => foldAccentsUpper(mg) === foldedSuggestion,
    );
    if (matchedCanonical) {
      return matchedCanonical;
    }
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
