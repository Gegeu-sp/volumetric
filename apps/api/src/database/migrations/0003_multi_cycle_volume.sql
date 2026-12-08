-- Feature 003: Suporte a volume multi-ciclo e ajuste de timeout padrão Ollama
ALTER TABLE workout_sessions
  ADD COLUMN IF NOT EXISTS cycle_count INTEGER NOT NULL DEFAULT 1;

ALTER TABLE workout_sessions
  ADD COLUMN IF NOT EXISTS cycles_json JSONB;

CREATE TABLE IF NOT EXISTS workout_exercise_cycles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exercise_id UUID NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
    cycle_number INTEGER NOT NULL,
    cycle_label VARCHAR(60),
    sets INTEGER NOT NULL DEFAULT 0,
    reps_per_set INTEGER NOT NULL DEFAULT 0,
    load_kg NUMERIC(8, 2),
    total_reps INTEGER GENERATED ALWAYS AS (sets * reps_per_set) STORED,
    tonnage_kg NUMERIC(12, 2) GENERATED ALWAYS AS (
        CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END
    ) STORED
);

CREATE INDEX IF NOT EXISTS idx_exercise_cycles_exercise
  ON workout_exercise_cycles(exercise_id, cycle_number);

UPDATE ai_provider_preferences
  SET timeout_ms = 300000
  WHERE id = 1 AND timeout_ms = 120000;
