export const MUSCLE_GROUPS = [
  'Quadríceps',
  'Posteriores',
  'Glúteos',
  'Adutores / Abdutores',
  'Panturrilhas',
  'Peitoral',
  'Dorsais',
  'Ombros',
  'Bíceps',
  'Tríceps',
  'Core / Abdômen',
  'Cárdio / Mobilidade',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EXERCISE_TYPES = [
  'Principal',
  'Aquecimento',
  'Cárdio',
  'Desaquecimento',
] as const;

export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const CYCLE_RULES = [
  'all',
  'header',
  'ciclo1',
  'ciclo2',
  'ciclo3',
  'ciclo4',
  'ciclo5',
  'ciclo6',
] as const;

export type CycleRule = (typeof CYCLE_RULES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  'Quadríceps': '#4f46e5',
  'Posteriores': '#7c3aed',
  'Glúteos': '#db2777',
  'Adutores / Abdutores': '#e11d48',
  'Panturrilhas': '#ea580c',
  'Peitoral': '#0284c7',
  'Dorsais': '#0d9488',
  'Ombros': '#d97706',
  'Bíceps': '#2563eb',
  'Tríceps': '#0891b2',
  'Core / Abdômen': '#16a34a',
  'Cárdio / Mobilidade': '#64748b',
};

export interface MappingRule {
  exerciseKeyword: string;
  muscleGroup: MuscleGroup;
  defaultIncludeInVolume?: boolean;
}

export const DEFAULT_MAPPINGS: readonly MappingRule[] = [
  { exerciseKeyword: 'PUXADA', muscleGroup: 'Dorsais', defaultIncludeInVolume: true },
  { exerciseKeyword: 'LAT PULL DOWN', muscleGroup: 'Dorsais', defaultIncludeInVolume: true },
  { exerciseKeyword: 'REMADA', muscleGroup: 'Dorsais', defaultIncludeInVolume: true },
  { exerciseKeyword: 'SUPINO', muscleGroup: 'Peitoral', defaultIncludeInVolume: true },
  { exerciseKeyword: 'CRUCIFIXO', muscleGroup: 'Peitoral', defaultIncludeInVolume: true },
  { exerciseKeyword: 'PEC FLY', muscleGroup: 'Peitoral', defaultIncludeInVolume: true },
  { exerciseKeyword: 'EXTENSÃO DOS JOELHOS', muscleGroup: 'Quadríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'LEG EXTENSION', muscleGroup: 'Quadríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'AGACHAMENTO', muscleGroup: 'Quadríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'LEG PRESS', muscleGroup: 'Quadríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ADUÇÃO DO QUADRIL', muscleGroup: 'Adutores / Abdutores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ABDUÇÃO', muscleGroup: 'Adutores / Abdutores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'INNER THIGH', muscleGroup: 'Adutores / Abdutores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'OUTER THIGH', muscleGroup: 'Adutores / Abdutores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'FLEXÃO PLANTAR', muscleGroup: 'Panturrilhas', defaultIncludeInVolume: true },
  { exerciseKeyword: 'CALF EXTENSION', muscleGroup: 'Panturrilhas', defaultIncludeInVolume: true },
  { exerciseKeyword: 'PANTURRILHA', muscleGroup: 'Panturrilhas', defaultIncludeInVolume: true },
  { exerciseKeyword: 'DESENVOLVIMENTO', muscleGroup: 'Ombros', defaultIncludeInVolume: true },
  { exerciseKeyword: 'SHOULDER PRESS', muscleGroup: 'Ombros', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ELEVAÇÃO LATERAL', muscleGroup: 'Ombros', defaultIncludeInVolume: true },
  { exerciseKeyword: 'SWING', muscleGroup: 'Posteriores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'STIFF', muscleGroup: 'Posteriores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'FLEXÃO DE JOELHOS', muscleGroup: 'Posteriores', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ELEVAÇÃO PÉLVICA', muscleGroup: 'Glúteos', defaultIncludeInVolume: true },
  { exerciseKeyword: 'GLÚTEO', muscleGroup: 'Glúteos', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ROSCA', muscleGroup: 'Bíceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'TRÍCEPS', muscleGroup: 'Tríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'EXTENSÃO DOS COTOVELOS', muscleGroup: 'Tríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'TRÍCEPS PUSH DOWN', muscleGroup: 'Tríceps', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ABDOMINAL', muscleGroup: 'Core / Abdômen', defaultIncludeInVolume: true },
  { exerciseKeyword: 'PRANCHA', muscleGroup: 'Core / Abdômen', defaultIncludeInVolume: true },
  { exerciseKeyword: 'ROTAÇÃO DO TRONCO', muscleGroup: 'Core / Abdômen', defaultIncludeInVolume: true },
  { exerciseKeyword: 'OBLÍQUO', muscleGroup: 'Core / Abdômen', defaultIncludeInVolume: true },
  { exerciseKeyword: 'CAMINHAR', muscleGroup: 'Cárdio / Mobilidade', defaultIncludeInVolume: false },
  { exerciseKeyword: 'ALONGAMENTO', muscleGroup: 'Cárdio / Mobilidade', defaultIncludeInVolume: false },
  { exerciseKeyword: 'MOBILIDADE', muscleGroup: 'Cárdio / Mobilidade', defaultIncludeInVolume: false },
  { exerciseKeyword: 'CIRCUNDUÇÃO', muscleGroup: 'Cárdio / Mobilidade', defaultIncludeInVolume: false },
  { exerciseKeyword: 'ADUÇÃO DAS ESCÁPULAS', muscleGroup: 'Cárdio / Mobilidade', defaultIncludeInVolume: false },
  { exerciseKeyword: 'RETRAÇÃO ESCAPULAR', muscleGroup: 'Cárdio / Mobilidade', defaultIncludeInVolume: false },
];

export const SEED_STUDENT = {
  studentCode: '14098',
  fullName: 'SUELI MENEZES PAIE',
  notes: 'Condicionamento Físico — Plano Anual',
} as const;

export const CYCLE_DEMO_MAP: Record<CycleRule, { sets: number; reps: number; label: string }> = {
  all: { sets: 3, reps: 12, label: 'Todos os Ciclos (Ciclos 1–4)' },
  header: { sets: 3, reps: 12, label: 'Padrão Cabeçalho (3x12)' },
  ciclo1: { sets: 3, reps: 8, label: 'Ciclo 1 (3x8)' },
  ciclo2: { sets: 3, reps: 10, label: 'Ciclo 2 (3x10)' },
  ciclo3: { sets: 3, reps: 10, label: 'Ciclo 3 (3x10)' },
  ciclo4: { sets: 4, reps: 10, label: 'Ciclo 4 (4x10)' },
  ciclo5: { sets: 3, reps: 12, label: 'Ciclo 5 (3x12)' },
  ciclo6: { sets: 4, reps: 12, label: 'Ciclo 6 (4x12)' },
};

export interface DemoCycleDefinition {
  cycleNumber: number;
  label: string;
  defaultSets: number;
  defaultReps: number;
  includeInVolume: boolean;
}

export const DEMO_MULTI_CYCLES: readonly DemoCycleDefinition[] = [
  { cycleNumber: 1, label: 'Ciclo 1 (3x8)', defaultSets: 3, defaultReps: 8, includeInVolume: true },
  { cycleNumber: 2, label: 'Ciclo 2 (3x10)', defaultSets: 3, defaultReps: 10, includeInVolume: true },
  { cycleNumber: 3, label: 'Ciclo 3 (4x10)', defaultSets: 4, defaultReps: 10, includeInVolume: true },
  { cycleNumber: 4, label: 'Ciclo 4 (3x12)', defaultSets: 3, defaultReps: 12, includeInVolume: true },
];

export interface DemoExerciseTemplate {
  sequence: number;
  name: string;
  equipment: string;
  type: ExerciseType;
  setsOverride?: number;
  repsOverride?: number;
  loadKg: number | null;
  suggestedMuscleGroup: MuscleGroup;
  notes: string | null;
}

export const DEMO_EXERCISES_BASE: readonly DemoExerciseTemplate[] = [
  { sequence: 1, name: 'EXTENSÃO DO QUADRIL (Mobilidade)', equipment: 'PESO CORPORAL', type: 'Aquecimento', setsOverride: 2, repsOverride: 10, loadKg: null, suggestedMuscleGroup: 'Cárdio / Mobilidade', notes: null },
  { sequence: 2, name: 'ALONGAMENTO DOS ABDUTORES DO QUADRIL', equipment: 'COLCHONETE', type: 'Aquecimento', setsOverride: 2, repsOverride: 10, loadKg: null, suggestedMuscleGroup: 'Cárdio / Mobilidade', notes: null },
  { sequence: 3, name: 'PUXADA', equipment: 'LAT PULL DOWN / MID ROW', type: 'Principal', loadKg: 25, suggestedMuscleGroup: 'Dorsais', notes: 'Polia Alta, Usar 2 alças (Manoplas)' },
  { sequence: 4, name: 'SUPINO INCLINADO', equipment: 'HALTER / BANCO INCLINADO', type: 'Principal', loadKg: 14, suggestedMuscleGroup: 'Peitoral', notes: 'Pegada pronada, bilateral' },
  { sequence: 5, name: 'EXTENSÃO DOS JOELHOS', equipment: 'LEG EXTENSION', type: 'Principal', loadKg: 35, suggestedMuscleGroup: 'Quadríceps', notes: null },
  { sequence: 6, name: 'ADUÇÃO DO QUADRIL', equipment: 'INNER THIGH ADDUCTOR', type: 'Principal', loadKg: 30, suggestedMuscleGroup: 'Adutores / Abdutores', notes: null },
  { sequence: 7, name: 'CRUCIFIXO RETO', equipment: 'PEC FLY REAR DELT', type: 'Principal', loadKg: 20, suggestedMuscleGroup: 'Peitoral', notes: null },
  { sequence: 8, name: 'DESENVOLVIMENTO', equipment: 'SHOULDER PRESS', type: 'Principal', loadKg: 15, suggestedMuscleGroup: 'Ombros', notes: null },
  { sequence: 9, name: 'SWING BILATERAL', equipment: 'KETTLEBELL', type: 'Principal', loadKg: 12, suggestedMuscleGroup: 'Posteriores', notes: null },
  { sequence: 10, name: 'ABDOMINAL MOBILIZADOR DE TRONCO', equipment: 'PESO CORPORAL', type: 'Principal', repsOverride: 15, loadKg: null, suggestedMuscleGroup: 'Core / Abdômen', notes: null },
  { sequence: 11, name: 'CAMINHAR (30-40 min)', equipment: 'ESTEIRA', type: 'Cárdio', setsOverride: 1, repsOverride: 1, loadKg: null, suggestedMuscleGroup: 'Cárdio / Mobilidade', notes: null },
  { sequence: 12, name: 'ALONGAMENTO EXTENSORES DO QUADRIL', equipment: 'FLEXABILITY POSTERIOR', type: 'Desaquecimento', setsOverride: 1, repsOverride: 1, loadKg: null, suggestedMuscleGroup: 'Cárdio / Mobilidade', notes: null },
  { sequence: 13, name: 'ALONGAMENTO FLEXORES DO QUADRIL', equipment: 'FLEXABILITY ANTERIOR', type: 'Desaquecimento', setsOverride: 1, repsOverride: 1, loadKg: null, suggestedMuscleGroup: 'Cárdio / Mobilidade', notes: null },
];

export const DEMO_TRANSCRIPTION_FIXTURE = {
  metadata: {
    detected_student_name: 'SUELI MENEZES PAIE',
    detected_student_code: '14098',
    workout_split: 'Parcela C',
    cycle_detected: 'Padrão Cabeçalho (3x12)',
    confidence_notes: 'Fixture offline demonstrativa alinhada às capturas de referência.',
  },
  exercises: DEMO_EXERCISES_BASE.map((item) => ({
    sequence: item.sequence,
    name: item.name,
    equipment: item.equipment,
    type: item.type,
    sets: item.setsOverride ?? 3,
    reps: item.repsOverride ?? 12,
    load_kg: item.loadKg,
    suggested_muscle_group: item.suggestedMuscleGroup,
    include_in_volume: item.type === 'Principal',
    notes: item.notes,
  })),
};

export const BENCHMARK_REFERENCE_CASE = {
  studentName: 'SUELI MENEZES PAIE',
  studentCode: '14098',
  workoutSplit: 'Parcela C',
  rawStructureText: [
    'Aluno: 14098 - SUELI MENEZES PAIE | Parcela C',
    'Seq | Exercício | Equipamento | Tipo',
    '1 | EXTENSÃO DO QUADRIL (Mobilidade) | PESO CORPORAL | Aquecimento',
    '2 | ALONGAMENTO DOS ABDUTORES DO QUADRIL | COLCHONETE | Aquecimento',
    '3 | PUXADA | LAT PULL DOWN / MID ROW | Principal',
    '4 | SUPINO INCLINADO | HALTER / BANCO INCLINADO | Principal',
    '5 | EXTENSÃO DOS JOELHOS | LEG EXTENSION | Principal',
    '6 | ADUÇÃO DO QUADRIL | INNER THIGH ADDUCTOR | Principal',
    '7 | CRUCIFIXO RETO | PEC FLY REAR DELT | Principal',
    '8 | DESENVOLVIMENTO | SHOULDER PRESS | Principal',
    '9 | SWING BILATERAL | KETTLEBELL | Principal',
    '10 | ABDOMINAL MOBILIZADOR DE TRONCO | PESO CORPORAL | Principal',
    '11 | CAMINHAR (30-40 min) | ESTEIRA | Cárdio',
    '12 | ALONGAMENTO EXTENSORES DO QUADRIL | FLEXABILITY POSTERIOR | Desaquecimento',
    '13 | ALONGAMENTO FLEXORES DO QUADRIL | FLEXABILITY ANTERIOR | Desaquecimento',
  ].join('\n'),
  rawExecutionText: [
    'MÚLTIPLAS SÉRIES - PADRÃO CABEÇALHO 3 X 12 REPS | CICLO 5: 3x12',
    '1. EXTENSÃO DO QUADRIL (Mobilidade): 2x10, Carga: 0 kg',
    '2. ALONGAMENTO DOS ABDUTORES DO QUADRIL: 2x10, Carga: 0 kg',
    '3. PUXADA: 3x12, Carga: 25 kg',
    '4. SUPINO INCLINADO: 3x12, Carga: 14 kg',
    '5. EXTENSÃO DOS JOELHOS: 3x12, Carga: 35 kg',
    '6. ADUÇÃO DO QUADRIL: 3x12, Carga: 30 kg',
    '7. CRUCIFIXO RETO: 3x12, Carga: 20 kg',
    '8. DESENVOLVIMENTO: 3x12, Carga: 15 kg',
    '9. SWING BILATERAL: 3x12, Carga: 12 kg',
    '10. ABDOMINAL MOBILIZADOR DE TRONCO: 3x15, Carga: sem carga',
    '11. CAMINHAR (30-40 min): 1x1, Carga: sem carga',
    '12. ALONGAMENTO EXTENSORES DO QUADRIL: 1x1, Carga: sem carga',
    '13. ALONGAMENTO FLEXORES DO QUADRIL: 1x1, Carga: sem carga',
  ].join('\n'),
  expectedExercises: DEMO_EXERCISES_BASE,
} as const;
