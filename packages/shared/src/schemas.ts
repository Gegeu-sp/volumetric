import { z } from 'zod';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  CYCLE_RULES,
  EXERCISE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  MUSCLE_GROUPS,
} from './constants';

export const MuscleGroupSchema = z.enum(MUSCLE_GROUPS);
export const ExerciseTypeSchema = z.enum(EXERCISE_TYPES);
export const CycleRuleSchema = z.enum(CYCLE_RULES);
export const ImageMimeTypeSchema = z.enum(ALLOWED_IMAGE_MIME_TYPES);

const nonEmptyTrimmedString = (max: number, label: string) =>
  z
    .string({ required_error: `${label} é obrigatório.` })
    .trim()
    .min(1, `${label} não pode ficar vazio.`)
    .max(max, `${label} deve ter no máximo ${max} caracteres.`);

export const CreateStudentSchema = z.object({
  studentCode: nonEmptyTrimmedString(50, 'Código do aluno'),
  fullName: nonEmptyTrimmedString(180, 'Nome completo'),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const UpdateStudentSchema = z
  .object({
    studentCode: nonEmptyTrimmedString(50, 'Código do aluno').optional(),
    fullName: nonEmptyTrimmedString(180, 'Nome completo').optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine(
    (data) =>
      data.studentCode !== undefined ||
      data.fullName !== undefined ||
      data.notes !== undefined,
    { message: 'Informe ao menos um campo para atualização.' },
  );

export const UpsertMappingSchema = z.object({
  exerciseKeyword: nonEmptyTrimmedString(150, 'Palavra-chave'),
  muscleGroup: MuscleGroupSchema,
  defaultIncludeInVolume: z.boolean().optional().default(true),
});

export const UpdateMappingSchema = z
  .object({
    muscleGroup: MuscleGroupSchema.optional(),
    defaultIncludeInVolume: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.muscleGroup !== undefined ||
      data.defaultIncludeInVolume !== undefined,
    { message: 'Informe muscleGroup ou defaultIncludeInVolume para atualizar.' },
  );

export const PresignUploadSchema = z.object({
  studentId: z.string().uuid('Identificador de aluno inválido.'),
  slot: z.union([z.literal(1), z.literal(2)]),
  mimeType: ImageMimeTypeSchema,
  sizeBytes: z
    .number()
    .int()
    .min(1, 'Arquivo vazio.')
    .max(MAX_IMAGE_SIZE_BYTES, 'A imagem excede o limite de 10 MB.'),
});

export const AnalyzeTranscriptionSchema = z
  .object({
    studentId: z.string().uuid('Identificador de aluno inválido.'),
    structureImageKey: z.string().trim().min(1).nullable().optional(),
    executionImageKey: z.string().trim().min(1).nullable().optional(),
    cycleRule: CycleRuleSchema,
    ignoreWarmup: z.boolean().default(true),
  })
  .refine(
    (data) => Boolean(data.structureImageKey || data.executionImageKey),
    { message: 'Envie ao menos uma imagem (Imagem 1 ou Imagem 2) para análise.' },
  );

export const DemoTranscriptionSchema = z.object({
  cycleRule: CycleRuleSchema.default('header'),
  ignoreWarmup: z.boolean().default(true),
});

export const DraftExerciseSchema = z.object({
  sequenceOrder: z.number().int().min(1),
  exerciseName: nonEmptyTrimmedString(180, 'Nome do exercício'),
  equipment: z.string().trim().max(120).nullable().optional(),
  exerciseType: ExerciseTypeSchema,
  muscleGroup: MuscleGroupSchema,
  includeInVolume: z.boolean(),
  sets: z.number().int().min(0),
  repsPerSet: z.number().int().min(0),
  loadKg: z.number().min(0).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const CreateWorkoutSessionSchema = z.object({
  workoutDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data da sessão deve estar no formato YYYY-MM-DD.'),
  splitLabel: nonEmptyTrimmedString(50, 'Parcela / Nome do treino'),
  cycleReference: z.string().trim().max(50).nullable().optional(),
  structureImageKey: z.string().trim().min(1).nullable().optional(),
  executionImageKey: z.string().trim().min(1).nullable().optional(),
  rawAiResponse: z.record(z.unknown()).nullable().optional(),
  learnMappings: z.boolean().default(true),
  exercises: z
    .array(DraftExerciseSchema)
    .min(1, 'Adicione pelo menos um exercício com nome antes de salvar.'),
});

export const VisionExerciseSchema = z
  .object({
    sequence: z.number().int().min(1),
    name: nonEmptyTrimmedString(180, 'Nome do exercício'),
    equipment: z.string().nullable(),
    type: ExerciseTypeSchema,
    sets: z.number().int().min(0),
    reps: z.number().int().min(0),
    load_kg: z.number().min(0).nullable(),
    suggested_muscle_group: MuscleGroupSchema,
    include_in_volume: z.boolean(),
    notes: z.string().nullable(),
  })
  .strict();

export const VisionMetadataSchema = z
  .object({
    detected_student_name: z.string().nullable(),
    detected_student_code: z.string().nullable(),
    workout_split: z.string().min(1),
    cycle_detected: z.string(),
    confidence_notes: z.string(),
  })
  .strict();

export const VisionTranscriptionSchema = z
  .object({
    metadata: VisionMetadataSchema,
    exercises: z.array(VisionExerciseSchema).min(1),
  })
  .strict();

export type CreateStudentInput = z.infer<typeof CreateStudentSchema>;
export type UpdateStudentInput = z.infer<typeof UpdateStudentSchema>;
export type UpsertMappingInput = z.infer<typeof UpsertMappingSchema>;
export type UpdateMappingInput = z.infer<typeof UpdateMappingSchema>;
export type PresignUploadInput = z.infer<typeof PresignUploadSchema>;
export type AnalyzeTranscriptionInput = z.infer<typeof AnalyzeTranscriptionSchema>;
export type DemoTranscriptionInput = z.infer<typeof DemoTranscriptionSchema>;
export type DraftExerciseInput = z.infer<typeof DraftExerciseSchema>;
export type CreateWorkoutSessionInput = z.infer<typeof CreateWorkoutSessionSchema>;
export type VisionTranscriptionPayload = z.infer<typeof VisionTranscriptionSchema>;
