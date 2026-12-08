import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const students = pgTable('students', {
  id: uuid('id').defaultRandom().primaryKey(),
  studentCode: varchar('student_code', { length: 50 }).notNull().unique(),
  fullName: varchar('full_name', { length: 180 }).notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const exerciseMuscleMappings = pgTable('exercise_muscle_mappings', {
  id: uuid('id').defaultRandom().primaryKey(),
  exerciseKeyword: varchar('exercise_keyword', { length: 150 }).notNull().unique(),
  muscleGroup: varchar('muscle_group', { length: 80 }).notNull(),
  defaultIncludeInVolume: boolean('default_include_in_volume').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const workoutSessions = pgTable('workout_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  workoutDate: date('workout_date', { mode: 'string' }).defaultNow().notNull(),
  splitLabel: varchar('split_label', { length: 50 }),
  cycleReference: varchar('cycle_reference', { length: 50 }),
  structureImageUrl: text('structure_image_url'),
  executionImageUrl: text('execution_image_url'),
  rawAiResponse: jsonb('raw_ai_response').$type<Record<string, unknown> | null>(),
  totalSets: integer('total_sets').default(0).notNull(),
  totalReps: integer('total_reps').default(0).notNull(),
  totalTonnage: numeric('total_tonnage', { precision: 12, scale: 2 })
    .default('0')
    .notNull(),
  cycleCount: integer('cycle_count').default(1).notNull(),
  cyclesJson: jsonb('cycles_json').$type<
    Array<{
      cycleNumber: number;
      label: string;
      defaultSets?: number | null;
      defaultReps?: number | null;
      includeInVolume: boolean;
    }> | null
  >(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const workoutExercises = pgTable('workout_exercises', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id')
    .notNull()
    .references(() => workoutSessions.id, { onDelete: 'cascade' }),
  sequenceOrder: integer('sequence_order').notNull(),
  exerciseName: varchar('exercise_name', { length: 180 }).notNull(),
  equipment: varchar('equipment', { length: 120 }),
  exerciseType: varchar('exercise_type', { length: 50 }).default('Principal').notNull(),
  muscleGroup: varchar('muscle_group', { length: 80 }).notNull(),
  includeInVolume: boolean('include_in_volume').default(true).notNull(),
  sets: integer('sets').default(0).notNull(),
  repsPerSet: integer('reps_per_set').default(0).notNull(),
  loadKg: numeric('load_kg', { precision: 8, scale: 2 }),
  totalReps: integer('total_reps').generatedAlwaysAs(sql`sets * reps_per_set`),
  tonnageKg: numeric('tonnage_kg', { precision: 12, scale: 2 }).generatedAlwaysAs(
    sql`CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END`,
  ),
});

export const workoutExerciseCycles = pgTable('workout_exercise_cycles', {
  id: uuid('id').defaultRandom().primaryKey(),
  exerciseId: uuid('exercise_id')
    .notNull()
    .references(() => workoutExercises.id, { onDelete: 'cascade' }),
  cycleNumber: integer('cycle_number').notNull(),
  cycleLabel: varchar('cycle_label', { length: 60 }),
  sets: integer('sets').default(0).notNull(),
  repsPerSet: integer('reps_per_set').default(0).notNull(),
  loadKg: numeric('load_kg', { precision: 8, scale: 2 }),
  totalReps: integer('total_reps').generatedAlwaysAs(sql`sets * reps_per_set`),
  tonnageKg: numeric('tonnage_kg', { precision: 12, scale: 2 }).generatedAlwaysAs(
    sql`CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END`,
  ),
});

export const aiProviderPreferences = pgTable('ai_provider_preferences', {
  id: smallint('id').default(1).primaryKey(),
  provider: varchar('provider', { length: 20 }).default('cloud').notNull(),
  defaultLocalModel: varchar('default_local_model', { length: 180 }),
  timeoutMs: integer('timeout_ms').default(300000).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
