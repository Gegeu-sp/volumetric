# Data Model: Leitura Visual Resiliente e Contabilização de Volume Multi-Ciclo (`003-multi-cycle-volume-vision`)

## 1. Entidades de Domínio (`@volumetric/shared`)

### `WorkoutCycleDefinition`
- `cycleNumber`: `number` (inteiro >= 1)
- `label`: `string` (ex.: `"Ciclo 1 (3x8)"`, `"Ciclo 2"`)
- `defaultSets?`: `number | null`
- `defaultReps?`: `number | null`
- `includeInVolume`: `boolean` (default `true`)

### `ExerciseCycleEntry`
- `cycleNumber`: `number` (inteiro >= 1)
- `cycleLabel?`: `string | null`
- `sets`: `number` (inteiro >= 0)
- `repsPerSet`: `number` (inteiro >= 0)
- `loadKg?`: `number | null`

### `CycleSummaryMetric` & `WorkoutMetrics`
- `WorkoutMetrics` estendido retrocompatívelmente com:
  - `cycleCount?: number`
  - `cycleSummaries?: CycleSummaryMetric[]` onde cada item possui `cycleNumber`, `label`, `includeInVolume`, `totalSets`, `totalReps`, `totalTonnage`, `muscleGroups: MuscleGroupMetric[]`.

## 2. Schema PostgreSQL (`0003_multi_cycle_volume.sql`)

### Alterações em `workout_sessions`
- `cycle_count INTEGER NOT NULL DEFAULT 1`
- `cycles_json JSONB` — lista ordenada de `WorkoutCycleDefinition` revisada pelo treinador

### Nova tabela `workout_exercise_cycles`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `exercise_id UUID NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE`
- `cycle_number INTEGER NOT NULL`
- `cycle_label VARCHAR(60)`
- `sets INTEGER NOT NULL DEFAULT 0`
- `reps_per_set INTEGER NOT NULL DEFAULT 0`
- `load_kg NUMERIC(8, 2)`
- `total_reps INTEGER GENERATED ALWAYS AS (sets * reps_per_set) STORED`
- `tonnage_kg NUMERIC(12, 2) GENERATED ALWAYS AS (CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END) STORED`
- Índice `idx_exercise_cycles_exercise ON workout_exercise_cycles(exercise_id, cycle_number)`

### Atualização em `ai_provider_preferences`
- `UPDATE ai_provider_preferences SET timeout_ms = 300000 WHERE id = 1 AND timeout_ms = 120000;`

## 3. Fluxo de Estado & Invariantes
- Se `exercises[i].cycles` está presente e `cycles` possui ciclos com `includeInVolume = true`, os totais consolidados da sessão (`workout_sessions.total_sets`, `total_reps`, `total_tonnage`) e do exercício (`workout_exercises.sets` acumulado, `reps_per_set` médio/representativo ou resumo) refletem a soma exata dos ciclos ativos; os valores individuais por ciclo ficam preservados em `workout_exercise_cycles`.
- Se `cycles` estiver vazio ou ausente (sessões legadas ou modo de 1 ciclo), `calculateWorkoutMetrics` usa `sets`, `repsPerSet` e `loadKg` exatamente como na versão anterior.
