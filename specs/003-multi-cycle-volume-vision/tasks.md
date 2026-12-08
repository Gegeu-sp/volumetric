---
description: "Lista de tarefas ordenada para Leitura Visual Resiliente e Contabilização de Volume Multi-Ciclo (003-multi-cycle-volume-vision)"
---

# Tasks: Leitura Visual Resiliente e Volume Multi-Ciclo

## Phase 1: Shared Domain, Resilient Coercion & Multi-Cycle Math

- [X] T001 Add `'all'` cycle rule and `DEMO_MULTI_CYCLES` in `packages/shared/src/constants.ts`
- [X] T002 Add multi-cycle Zod schemas (`WorkoutCycleDefinitionSchema`, `ExerciseCycleEntrySchema`, `VisionCycleMetaSchema`, `VisionExerciseCycleSchema`) with optional fields on `VisionMetadataSchema`, `VisionExerciseSchema`, `DraftExerciseSchema`, and `CreateWorkoutSessionSchema` in `packages/shared/src/schemas.ts`
- [X] T003 Extend `calculateWorkoutMetrics`, add `calculateExerciseTotalVolume`, `CycleSummaryMetric`, and multi-cycle `buildDashboardSummaryText` in `packages/shared/src/metrics.ts`
- [X] T004 Implement resilient `coerceRawVisionPayload`, enhance `sanitizeModelJsonText` (trailing commas), integrate into `validateSanitizedVisionPayload` in `packages/shared/src/local-ai.ts`, and export via `packages/shared/src/index.ts`
- [X] T005 Add unit tests for `coerceRawVisionPayload` and multi-cycle `calculateWorkoutMetrics` in `packages/shared/tests/local-ai.spec.ts` and `packages/shared/tests/metrics.spec.ts`

## Phase 2: Backend Vision Fix, Migration & Multi-Cycle API

- [X] T006 Create migration `apps/api/src/database/migrations/0003_multi_cycle_volume.sql` (`cycle_count`, `cycles_json`, `workout_exercise_cycles`, `timeout_ms = 300000`) and map in `apps/api/src/database/schema.ts`
- [X] T007 Update `OllamaClient` (`num_ctx`: 12288 for 2 images / 8192 for 1 image / 4096 for text, `num_predict: 4096`, `formatMode?: 'schema' | 'json'`) in `apps/api/src/local-ai/ollama.client.ts`
- [X] T008 Update `LocalAiService` (multi-cycle schema & prompt for Image 1 + Image 2, automatic one-shot retry with `formatMode: 'json'` on invalid schema/parse) in `apps/api/src/local-ai/local-ai.service.ts`
- [X] T009 Update `VisionService` (multi-cycle Gemini schema + `validateSanitizedVisionPayload`) in `apps/api/src/vision/vision.service.ts`
- [X] T010 Update `TranscriptionsService` (propagate `cycles`, normalize per-exercise cycle entries, support `cycleRule === 'all'` in `generateDemo`) in `apps/api/src/transcriptions/transcriptions.service.ts`
- [X] T011 Update `SessionsService` (persist & read `workout_exercise_cycles`, `cycle_count`, `cycles_json`, compute accumulated `WorkoutMetrics`) in `apps/api/src/sessions/sessions.service.ts`
- [X] T012 Extend `apps/api/test/local-ai.integration.spec.ts` and `apps/api/test/sessions.integration.spec.ts` for dual-image fallback, coercion, multi-cycle transcription, and persistence

## Phase 3: Frontend Multi-Cycle UX & Verification

- [X] T013 Update `apps/web/src/api/client.ts` and `apps/web/src/state/workflow.tsx` with multi-cycle types
- [X] T014 Update `Step2Upload.tsx` (add `'all'` option first) and `App.tsx` (default `'all'`, propagate `cycles`)
- [X] T015 Update `Step3Review.tsx` (Ciclos da Ficha panel, toggle/add/remove cycle, per-cycle & accumulated tabs, 4 KPI cards)
- [X] T016 Update `Step4Dashboard.tsx` (cycle scope selector `Todos os Ciclos` vs `Ciclo N` + `Resumo por Ciclo` breakdown)
- [X] T017 Add frontend multi-cycle tests in `apps/web/tests/review-flow.spec.tsx` and `apps/web/tests/dashboard.spec.tsx`
- [X] T018 Run full monorepo `build`, `typecheck`, `test`, live dual-image `qwen2.5vl:3b` test, and update `README.md`
