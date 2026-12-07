---

description: "Lista de tarefas ordenada por dependências para implementação do VoluMetric (MVP Estático + Arquitetura Completa de Produção)"
---

# Tasks: Gestão de Alunos e Quantificação de Volume de Treino (VoluMetric)

**Input**: Design documents from `/specs/001-workout-volume-tracking/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/openapi.yaml`, `contracts/vision-transcription.schema.json`, `quickstart.md`

**Tests**: Testes automatizados incluídos conforme exigência da Constituição (Princípios II, III e Fluxo de Desenvolvimento: motor determinístico, mapeamento muscular, contrato JSON Schema de visão, integração de API/PostgreSQL e componentes críticos).

**Organization**: Tarefas agrupadas por história de usuário (`US1`–`US5`) para permitir entrega incremental e validação independente de cada fatia funcional, com bootstrap imediato da Fase A (`mvp/index.html`) e construção completa da Fase B (`packages/shared`, `apps/api`, `apps/web`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos distintos, sem dependência de tarefa incompleta)
- **[Story]**: História de usuário correspondente (`[US1]` a `[US5]`) — obrigatório apenas nas fases de histórias de usuário
- Todos os itens incluem caminhos exatos de arquivos e restrições literais de `data-model.md` e `contracts/`

## Path Conventions

- **Fase A (MVP Estático)**: `mvp/index.html`
- **Domínio Compartilhado**: `packages/shared/src/`, `packages/shared/tests/`
- **Backend NestJS**: `apps/api/src/`, `apps/api/test/`
- **Frontend React + Vite**: `apps/web/src/`, `apps/web/tests/`
- **Infraestrutura Local**: `infra/docker-compose.yml`

---

## Phase 1: Setup (Shared Infrastructure & Static MVP Bootstrap)

**Purpose**: Inicialização do monorepo npm workspaces, configuração dos 3 pacotes TypeScript, infraestrutura local opcional (PostgreSQL 16 + MinIO) e entrega imediata da Fase A (`mvp/index.html`).

- [X] T001 Create monorepo directory layout (`mvp/`, `packages/shared/`, `apps/api/`, `apps/web/`, `infra/`) and root npm workspaces manifest in `package.json`
- [X] T002 [P] Initialize `@volumetric/shared` workspace with TypeScript 5.7, Zod, Vitest, and Ajv dependencies in `packages/shared/package.json` and `packages/shared/tsconfig.json`
- [X] T003 [P] Initialize NestJS 11 backend workspace (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`, `@google/genai`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `drizzle-orm`, `pg`, `helmet`, `zod`, `vitest`, `supertest`) in `apps/api/package.json`, `apps/api/tsconfig.json`, and `apps/api/.env.example`
- [X] T004 [P] Initialize React 19 + Vite 6 + TypeScript + Tailwind CSS 4 + Chart.js (`chart.js`, `react-chartjs-2`, `lucide-react`) frontend workspace in `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/vite.config.ts`, and `apps/web/index.html`
- [X] T005 [P] Create local Docker Compose stack for PostgreSQL 16 (`volumetric` DB) and MinIO S3-compatible bucket auto-provisioning in `infra/docker-compose.yml`
- [X] T006 [P] Deliver Phase A standalone static MVP implementing the 4-step workflow (`Aluno -> Imagens -> Revisão -> Dashboard`), `localStorage` keys (`volumetric_students_v1`, `volumetric_workouts_v1`, `volumetric_mappings_v1`), 12 canonical muscle groups, 28 default mappings, offline demo fixture, manual entry fallback, HTML XSS escaping, `@media print`, and session-only optional Gemini API key input (never hardcoded) in `mvp/index.html`
- [X] T007 [P] Configure repository ignore rules (`.env`, `node_modules/`, `dist/`, `.local-uploads/`, coverage) in `.gitignore`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Núcleo determinístico compartilhado (`@volumetric/shared`), schema/migrações PostgreSQL 16 com colunas geradas, bootstrap NestJS com segurança/erros/healthcheck e base de cliente HTTP + estado guiado em 4 etapas no frontend.

**⚠️ CRITICAL**: Nenhuma história de usuário da Fase B pode iniciar antes da conclusão desta fase.

- [X] T008 Define canonical domain constants in `packages/shared/src/constants.ts`: 12 exact `MUSCLE_GROUPS` (`Quadríceps`, `Posteriores`, `Glúteos`, `Adutores / Abdutores`, `Panturrilhas`, `Peitoral`, `Dorsais`, `Ombros`, `Bíceps`, `Tríceps`, `Core / Abdômen`, `Cárdio / Mobilidade`), 4 exact `EXERCISE_TYPES` (`Principal`, `Aquecimento`, `Cárdio`, `Desaquecimento`), 7 `CYCLE_RULES` (`header`, `ciclo1`..`ciclo6`), `MUSCLE_COLORS`, 28 initial `DEFAULT_MAPPINGS`, and `DEMO_TRANSCRIPTION_FIXTURE`
- [X] T009 [P] Define shared Zod validation schemas enforcing exact `data-model.md` constraints (`studentCode` trimmed non-empty `<= 50`, `fullName` trimmed non-empty `<= 180`, `exerciseKeyword` trimmed non-empty `<= 150`, `splitLabel <= 50`, `cycleReference <= 50`, `exerciseName` trimmed non-empty `<= 180`, `equipment <= 120`, `sets >= 0` int, `repsPerSet >= 0` int, `loadKg` nullable `>= 0`, `sizeBytes` `1..10485760`, `mimeType` enum `image/png|image/jpeg|image/webp`, and `VisionTranscriptionSchema`) in `packages/shared/src/schemas.ts`
- [X] T010 [P] Implement deterministic quantification engine (`calculateWorkoutMetrics`, `formatNumberPtBr`, `formatDatePtBr`, `buildDashboardSummaryText`) enforcing `totalReps = sets * repsPerSet`, `tonnageKg = loadKg !== null && loadKg > 0 ? sets * repsPerSet * loadKg : 0`, filtering `includeInVolume === true`, descending sort by `sets`, and zero-safe `percentageOfSets` when `totalSets === 0` in `packages/shared/src/metrics.ts`
- [X] T011 [P] Implement muscle mapping resolver (`matchMuscleGroup` case-insensitive substring over `"${name} ${equipment}"` prioritizing custom dictionary before valid canonical AI suggestion, fallback `'Quadríceps'`, and `normalizeExerciseType`) in `packages/shared/src/mapping.ts` and export public API in `packages/shared/src/index.ts`
- [X] T012 [P] Write Vitest unit and JSON Schema contract tests covering `calculateWorkoutMetrics` (with load, `null`/`0` load, all excluded, exact sums), `matchMuscleGroup` (custom priority & fallback), and Ajv validation against `specs/001-workout-volume-tracking/contracts/vision-transcription.schema.json` in `packages/shared/tests/metrics.spec.ts`, `packages/shared/tests/mapping.spec.ts`, and `packages/shared/tests/vision-contract.spec.ts`
- [X] T013 Create canonical PostgreSQL 16 migration verbatim per `data-model.md` (`pgcrypto`, `students` with `student_code VARCHAR(50) UNIQUE NOT NULL`, `full_name VARCHAR(180) NOT NULL`, `idx_students_code_lower` on `LOWER(TRIM(student_code))`; `exercise_muscle_mappings` with `exercise_keyword VARCHAR(150) UNIQUE NOT NULL`, `idx_mappings_keyword_upper`, and 12-group `CHECK`; `workout_sessions` with `ON DELETE CASCADE` and `raw_ai_response JSONB`; `workout_exercises` with `GENERATED ALWAYS AS (sets * reps_per_set) STORED` `total_reps` and `GENERATED ALWAYS AS (CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END) STORED` `tonnage_kg`; plus `idx_sessions_student_date`, `idx_exercises_session`, `idx_exercises_muscle`) in `apps/api/src/database/migrations/0001_initial_schema.sql`
- [X] T014 [P] Define Drizzle ORM schema mapping all 4 PostgreSQL tables, SQL migration runner script, and idempotent seed script (28 default mappings + optional seed student `14098` / `SUELI MENEZES PAIE`) in `apps/api/src/database/schema.ts`, `apps/api/src/database/migrate.ts`, `apps/api/src/database/seed.ts`, and `apps/api/drizzle.config.ts`
- [X] T015 [P] Implement environment config loader (`DATABASE_URL`, `PORT`, `WEB_ORIGIN`, `STORAGE_DRIVER=s3|local`, `S3_*`, `GEMINI_API_KEY`, `AUTH_MODE=disabled|bearer`, `API_AUTH_TOKEN`), optional bearer `TrainerAuthGuard`, standardized `ErrorResponse` exception filter, and Helmet/CORS `/api/v1` bootstrap in `apps/api/src/config/env.ts`, `apps/api/src/common/auth.guard.ts`, `apps/api/src/common/http-exception.filter.ts`, and `apps/api/src/main.ts`
- [X] T016 [P] Implement NestJS `DatabaseModule` (`pg` Pool + Drizzle provider) and `GET /api/v1/health` returning `{ status: "ok", database: "up", storage: "s3"|"local" }` in `apps/api/src/database/database.module.ts`, `apps/api/src/health/health.controller.ts`, and `apps/api/src/app.module.ts`
- [X] T017 [P] Implement typed frontend HTTP client matching `contracts/openapi.yaml` and direct S3 `PUT` upload helper in `apps/web/src/api/client.ts`
- [X] T018 [P] Implement 4-step workflow context/state with strict navigation guards (`Step 2` requires selected student, `Step 3` requires non-empty draft exercises, `Step 4` requires active session), toast container, `StepperHeader`, and `ConfirmModal` in `apps/web/src/state/workflow.tsx`, `apps/web/src/components/StepperHeader.tsx`, and `apps/web/src/components/ConfirmModal.tsx`

**Checkpoint**: Fundação pronta — `@volumetric/shared` testado, PostgreSQL migrado, API `/api/v1/health` funcional e shell de 4 etapas do frontend pronto. Histórias de usuário podem iniciar.

---

## Phase 3: User Story 1 - Cadastro de Alunos e Gestão de Histórico (Priority: P1) 🎯 MVP Core

**Goal**: Permitir cadastrar, buscar, editar, selecionar e remover alunos com código único case-insensitive, além de consultar e gerenciar o histórico cronológico decrescente de treinos do aluno selecionado.

**Independent Test**: Cadastrar aluno com código único, tentar duplicar código em maiúsculas/minúsculas (`409 Conflict`), filtrar por nome/código, editar aluno, confirmar estado vazio do histórico e validar bloqueio de navegação sem aluno selecionado.

### Implementation for User Story 1

- [X] T019 [P] [US1] Implement `StudentsService` (list with case-insensitive `?q=` filter on `full_name` and `student_code` + `sessionCount` aggregation, create/update normalizing `fullName.trim().toUpperCase()` and `studentCode.trim()`, enforcing case-insensitive uniqueness via `409 Conflict`, get by UUID, and cascade delete) in `apps/api/src/students/students.service.ts`
- [X] T020 [US1] Implement `StudentsController` (`GET /api/v1/students`, `POST /api/v1/students`, `GET /api/v1/students/:studentId`, `PATCH /api/v1/students/:studentId`, `DELETE /api/v1/students/:studentId`) and `StudentsModule`, registering it in `apps/api/src/app.module.ts`, in `apps/api/src/students/students.controller.ts` and `apps/api/src/students/students.module.ts`
- [X] T021 [P] [US1] Implement `StudentModal` with create/edit form (`fullName` required `<= 180`, `studentCode` required `<= 50` + 5-digit random code generator, optional `notes`) and inline conflict error toast handling in `apps/web/src/components/StudentModal.tsx`
- [X] T022 [US1] Implement `Step1Students` with live search input, student cards showing code badge and session count, selected student detail panel with descending chronological session cards (`data`, `splitLabel`, `cycleReference`, `totalSets`, `totalReps`, `totalTonnage`, `muscleGroupCount`), "Ver Dashboard" and confirmed delete actions, and empty-state CTA to Step 2 in `apps/web/src/steps/Step1Students.tsx`
- [X] T023 [US1] Integrate `Step1Students`, `StudentModal`, and active student header pill into `apps/web/src/App.tsx`

### Tests for User Story 1

- [X] T024 [P] [US1] Add Supertest API integration tests for `StudentsController` (create, case-insensitive duplicate `studentCode` returning `409`, `?q=` search, update, and `DELETE` cascade) in `apps/api/test/students.integration.spec.ts`

**Checkpoint**: User Story 1 funcional e testável de forma independente ponta a ponta.

---

## Phase 4: User Story 2 - Envio de Imagens do Treino e Transcrição Automática Assistida (Priority: P1)

**Goal**: Permitir upload seguro de até 2 imagens complementares (Estrutura + Execução) via URL pré-assinada S3-compatível (ou adaptador local em dev), executar transcrição multimodal via `gemini-3-flash-preview` no backend com backoff exponencial e cruzamento de ciclos, aplicando o dicionário muscular e encaminhando um rascunho efêmero (nunca salvo) para a Revisão — com fallback manual e modo demo offline.

**Independent Test**: Selecionar aluno, gerar URLs pré-assinadas para 2 imagens válidas, validar rejeição de arquivo não imagem ou `> 10 MB`, acionar `/transcriptions/demo` e `/transcriptions/analyze` (mockado/real), confirmar que nenhuma sessão foi salva no banco antes da Etapa 3 e testar preenchimento manual.

### Implementation for User Story 2

- [X] T025 [P] [US2] Implement `StorageService` (`StorageProvider` supporting `STORAGE_DRIVER=s3` via `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` for `PUT` presign and 15-min `GET` presign, plus `STORAGE_DRIVER=local` filesystem adapter with local dev upload/view routes) validating `slot` `1|2`, `mimeType` enum `image/png|image/jpeg|image/webp`, and `sizeBytes <= 10485760` in `apps/api/src/storage/storage.service.ts` and `apps/api/src/storage/storage.module.ts`
- [X] T026 [P] [US2] Implement `VisionService` using `@google/genai` targeting `gemini-3-flash-preview` exclusively server-side with `responseMimeType: "application/json"`, strict `responseSchema` aligned to `contracts/vision-transcription.schema.json`, cross-image gym prompt accepting `cycleRule` (`header`, `ciclo1`..`ciclo6`), exponential backoff retry (4 attempts: `1s`, `2s`, `4s`, `8s` + jitter on `429`/`5xx`), and Zod validation returning `422` on schema mismatch or `502`/`503` on upstream unavailability in `apps/api/src/vision/vision.service.ts` and `apps/api/src/vision/vision.module.ts`
- [X] T027 [US2] Implement `TranscriptionsService` loading staged images from `StorageService`, invoking `VisionService`, resolving `muscleGroup` via `matchMuscleGroup` with DB `exercise_muscle_mappings` priority, applying `ignoreWarmup` rule for `Aquecimento`/`Cárdio`/`Desaquecimento`, and implementing deterministic `/demo` generator returning ephemeral `TranscriptionDraftResponse` without writing to `workout_sessions` in `apps/api/src/transcriptions/transcriptions.service.ts`
- [X] T028 [US2] Implement `TranscriptionsController` (`POST /api/v1/uploads/presign`, `POST /api/v1/transcriptions/analyze`, `POST /api/v1/transcriptions/demo`) and `TranscriptionsModule` in `apps/api/src/transcriptions/transcriptions.controller.ts` and `apps/api/src/transcriptions/transcriptions.module.ts`
- [X] T029 [US2] Register `StorageModule`, `VisionModule`, and `TranscriptionsModule` in `apps/api/src/app.module.ts`
- [X] T030 [P] [US2] Implement `Step2Upload` with two drag-and-drop image zones (client-side MIME & `<= 10 MB` validation, preview, filename display, individual clear), `workoutDate` input (default today), `cycleRule` selector (`header`, `ciclo1`..`ciclo6`), `ignoreWarmup` checkbox (default checked), "Testar com Exemplo das Imagens Enviadas", "Preencher Manualmente", loading indicator, and error fallback toast in `apps/web/src/steps/Step2Upload.tsx`
- [X] T031 [US2] Connect `Step2Upload` presigned S3 upload flow, `/transcriptions/analyze`, `/transcriptions/demo`, and manual draft creation into `apps/web/src/App.tsx` and `apps/web/src/state/workflow.tsx`

### Tests for User Story 2

- [X] T032 [P] [US2] Add Supertest API integration tests for `/uploads/presign` (valid/invalid MIME and `> 10 MB`), `/transcriptions/demo`, and `/transcriptions/analyze` (mocked Gemini success, retry backoff on `429`/`5xx`, `502` error handling, and assertion that zero rows are inserted in `workout_sessions`) in `apps/api/test/transcriptions.integration.spec.ts`

**Checkpoint**: User Story 2 funcional — upload S3/local, visão computacional server-side, demo offline e fallback manual levam rascunho validável à Etapa 3 sem persistir dados prematuramente.

---

## Phase 5: User Story 3 - Revisão Humana Obrigatória e Validação da Transcrição (Priority: P1)

**Goal**: Garantir que toda sessão passe pela Tela de Revisão editável com conferência das imagens originais e recálculo em tempo real antes da persistência transacional ACID no PostgreSQL (incluindo `raw_ai_response` em `JSONB`, colunas geradas `total_reps`/`tonnage_kg` e aprendizado opcional no dicionário muscular).

**Independent Test**: Carregar rascunho na Etapa 3, abrir conferência visual das imagens, editar séries/reps/carga/inclusão/músculo, adicionar/remover linha, confirmar bloqueio quando não há exercício com nome preenchido, salvar com `learnMappings: true` e confirmar persistência correta em `workout_sessions`, `workout_exercises` e `exercise_muscle_mappings`.

### Implementation for User Story 3

- [X] T033 [US3] Implement `SessionsService` with ACID transaction in `createReviewedSession` (rejects empty/unnamed exercises with `400`, normalizes `loadKg <= 0` to `null`, recomputes `total_sets`/`total_reps`/`total_tonnage` via `@volumetric/shared`, inserts `workout_sessions` with `raw_ai_response JSONB` and `workout_exercises`, upserts `exercise_muscle_mappings` for names with `>= 3` chars when `learnMappings === true`), plus `listByStudent` (ordered by `workout_date DESC, created_at DESC`), `getDetail` (resolving pre-signed GET image URLs and `metrics`), and `deleteSession` in `apps/api/src/sessions/sessions.service.ts`
- [X] T034 [US3] Implement `SessionsController` (`GET /api/v1/students/:studentId/sessions`, `POST /api/v1/students/:studentId/sessions`, `GET /api/v1/sessions/:sessionId`, `DELETE /api/v1/sessions/:sessionId`) and `SessionsModule`, registering it in `apps/api/src/app.module.ts`, in `apps/api/src/sessions/sessions.controller.ts` and `apps/api/src/sessions/sessions.module.ts`
- [X] T035 [P] [US3] Implement `Step3Review` (mandatory review badge, toggleable original images drawer, editable `workoutDate`/`splitLabel`/`cycleReference`, real-time preview summary cards via `calculateWorkoutMetrics`, editable table with `includeInVolume`, `exerciseName`, `equipment`, `exerciseType`, `muscleGroup`, `sets >= 0`, `repsPerSet >= 0`, `loadKg >= 0` optional, live row volume, add/remove row, `learnMappings` checkbox checked by default, and save guard blocking empty exercise list) in `apps/web/src/steps/Step3Review.tsx`
- [X] T036 [US3] Connect `Step3Review` save handler to `POST /api/v1/students/:studentId/sessions` (updating student history, mappings cache, and active dashboard session) in `apps/web/src/App.tsx`

### Tests for User Story 3

- [X] T037 [P] [US3] Add Supertest API integration tests for `SessionsController` (`400` on empty exercises, `loadKg = null/0` yielding `tonnage_kg = 0`, PostgreSQL `GENERATED ALWAYS AS ... STORED` parity with `calculateWorkoutMetrics`, `raw_ai_response` JSONB audit persistence, `learnMappings` upsert, and `DELETE` cascade) in `apps/api/test/sessions.integration.spec.ts`
- [X] T038 [P] [US3] Add Vitest React component tests for `Step3Review` live totals recalculation, unchecked row exclusion, empty-name save validation, and step navigation guards in `apps/web/tests/review-flow.spec.tsx`

**Checkpoint**: Núcleo MVP de Produção (`US1` + `US2` + `US3`) completo com Human-in-the-Loop obrigatório e persistência auditável.

---

## Phase 6: User Story 4 - Dashboard de Quantificação de Volume e Exportação (Priority: P2)

**Goal**: Apresentar o Dashboard de Volume da sessão ativa (recém-salva ou reaberta do histórico) com 4 KPIs, gráfico horizontal comparativo alternável (`Séries`, `Reps`, `Tonelagem`), tabela por segmento com percentuais, detalhamento por exercício destacando itens fora do volume, cópia de resumo textual e impressão/PDF limpa.

**Independent Test**: Abrir sessão salva no Dashboard, conferir igualdade exata de totais entre cartões, gráfico, tabela de segmentos e resumo copiado (`SC-002`), alternar métricas do gráfico, validar sinalização de itens fora do volume e verificar ocultação de `.no-print` na impressão.

### Implementation for User Story 4

- [X] T039 [P] [US4] Implement horizontal bar chart component `MuscleVolumeChart` using `chart.js` + `react-chartjs-2` with metric switcher (`sets`, `reps`, `tonnage`), canonical `MUSCLE_COLORS`, and `pt-BR` formatted tooltips in `apps/web/src/components/MuscleVolumeChart.tsx`
- [X] T040 [US4] Implement `Step4Dashboard` (session header with student code/name/split/date/cycle, 4 KPI cards, `MuscleVolumeChart` with metric buttons, muscle group summary table with `percentageOfSets`, detailed exercises table dimming `Fora do volume` items, "Copiar Resumo" via `buildDashboardSummaryText`, "Imprimir / PDF" button, and "Novo Treino" CTA) in `apps/web/src/steps/Step4Dashboard.tsx`
- [X] T041 [P] [US4] Add responsive Tailwind base styles and `@media print` stylesheet rules hiding `.no-print` elements and enforcing white print background in `apps/web/src/index.css`
- [X] T042 [US4] Wire `Step4Dashboard` in `apps/web/src/App.tsx` to load session details via `GET /api/v1/sessions/:sessionId` from Step 3 save and Step 1 history, clearing `activeSessionId` when the active session is deleted

### Tests for User Story 4

- [X] T043 [P] [US4] Add Vitest React component tests for `Step4Dashboard` verifying 4 KPIs, chart metric switching, excluded exercise badge rendering, and exact parity of copied summary text (`SC-002`) in `apps/web/tests/dashboard.spec.tsx`

**Checkpoint**: User Story 4 funcional — jornada completa de 4 etapas operacional de ponta a ponta com exportação textual e PDF/impressão.

---

## Phase 7: User Story 5 - Gestão Personalizável do Dicionário de Mapeamento Muscular (Priority: P3)

**Goal**: Permitir consultar, adicionar, editar e excluir regras de associação palavra-chave → segmento muscular canônico a qualquer momento a partir da barra superior, refletindo imediatamente nas transcrições seguintes.

**Independent Test**: Abrir o modal de Mapeamento Muscular em qualquer etapa, cadastrar nova palavra-chave, atualizar segmento de regra existente, remover uma regra e verificar que uma nova transcrição aplica a regra atualizada com prioridade sobre a sugestão automática.

### Implementation for User Story 5

- [X] T044 [P] [US5] Implement `MappingsService` (list ordered rules, case-insensitive upsert by `UPPER(TRIM(exercise_keyword))` validating `exerciseKeyword <= 150` and canonical 12-value `muscleGroup`, update `muscleGroup`/`defaultIncludeInVolume`, and delete by UUID) in `apps/api/src/mappings/mappings.service.ts`
- [X] T045 [US5] Implement `MappingsController` (`GET /api/v1/mappings`, `POST /api/v1/mappings`, `PATCH /api/v1/mappings/:mappingId`, `DELETE /api/v1/mappings/:mappingId`) and `MappingsModule`, registering it in `apps/api/src/app.module.ts`, in `apps/api/src/mappings/mappings.controller.ts` and `apps/api/src/mappings/mappings.module.ts`
- [X] T046 [P] [US5] Implement `MappingModal` (add keyword + canonical 12-muscle dropdown form, live rule list with inline muscle update dropdown and delete button, toast feedback) in `apps/web/src/components/MappingModal.tsx`
- [X] T047 [US5] Wire `MappingModal` trigger button in `StepperHeader` and live `/api/v1/mappings` synchronization in `apps/web/src/App.tsx`

### Tests for User Story 5

- [X] T048 [P] [US5] Add Supertest API integration tests for `MappingsController` (list seeded rules, case-insensitive upsert, invalid muscle group `400`, update, delete, and verification that custom mapping overrides default in `/transcriptions/demo`) in `apps/api/test/mappings.integration.spec.ts`

**Checkpoint**: Todas as 5 histórias de usuário (`US1`–`US5`) completas e testáveis de forma independente.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Documentação raiz, revisão de segurança/XSS, scripts unificados de automação e validação ponta a ponta conforme `quickstart.md`.

- [X] T049 [P] Create root documentation covering Phase A (`mvp/index.html`) usage, Phase B setup (PostgreSQL, MinIO/S3, `STORAGE_DRIVER=local`, `GEMINI_API_KEY`), and architecture overview in `README.md`
- [X] T050 [P] Perform security and input-hardening audit (verify zero hardcoded keys, Helmet & CORS headers, MIME/size limits `<= 10 MB`, XSS literal escaping in `mvp/index.html` and React views) across `mvp/index.html` and `apps/api/src/main.ts`
- [X] T051 [P] Add root orchestration scripts (`dev`, `build`, `test`, `typecheck`, `db:migrate`, `db:seed`) in `package.json`
- [X] T052 Run full TypeScript typecheck and automated test suite across `packages/shared`, `apps/api`, and `apps/web` (`npm run typecheck` and `npm test`)
- [X] T053 Execute end-to-end validation walkthrough for Caminho A (`mvp/index.html`) and Caminho B (`apps/api` + `apps/web`) per `specs/001-workout-volume-tracking/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Sem dependências — inicia imediatamente (inclui entrega rápida da Fase A em `mvp/index.html`).
- **Phase 2 (Foundational)**: Depende da Phase 1 — **BLOQUEIA** todas as histórias de usuário da Fase B (`US1`–`US5`).
- **Phase 3 (`US1` — P1)**: Depende da Phase 2. Base de contexto de aluno para as demais telas.
- **Phase 4 (`US2` — P1)**: Depende da Phase 2 (e integra na UI com aluno selecionado da `US1`).
- **Phase 5 (`US3` — P1)**: Depende da Phase 2 e consome rascunhos produzidos por `US2` (ou entrada manual) para gravar sessões vinculadas a `US1`.
- **Phase 6 (`US4` — P2)**: Depende da `US3` (`GET /sessions/:id` e payload de sessão salva) para exibir o Dashboard completo.
- **Phase 7 (`US5` — P3)**: Depende da Phase 2 (backend/DB independentes; pode ser construída em paralelo a `US2`/`US3`/`US4` após Phase 2).
- **Phase 8 (Polish)**: Depende de todas as histórias concluídas.

### User Story Dependency Graph

```text
Phase 1 (Setup + mvp/index.html)
  └──► Phase 2 (Foundational: @volumetric/shared + PostgreSQL DDL + API/Web shell)
         ├──► Phase 3: US1 (P1 - Alunos e Histórico)
         │      └──► Phase 4: US2 (P1 - Upload S3 + Gemini 3 Flash / Demo)
         │             └──► Phase 5: US3 (P1 - Revisão Obrigatória + Persistência ACID)
         │                    └──► Phase 6: US4 (P2 - Dashboard de Volume + Exportação)
         └──► Phase 7: US5 (P3 - Gestão do Dicionário Muscular) [paralelizável após Phase 2]
                └──► Phase 8 (Polish & Quickstart Validation)
```

### Parallel Opportunities

- **Phase 1**: `T002`, `T003`, `T004`, `T005`, `T006`, `T007` podem rodar em paralelo após `T001`.
- **Phase 2**: `T009`, `T010`, `T011` em paralelo após `T008`; `T014`, `T015`, `T016`, `T017`, `T018` em paralelo após `T013`.
- **US1**: `T019` (API service) e `T021` (modal UI) em paralelo; `T024` (integration tests) após `T020`.
- **US2**: `T025` (`StorageService`), `T026` (`VisionService`) e `T030` (`Step2Upload`) em paralelo.
- **US3**: `T035` (`Step3Review`) em paralelo com `T033`/`T034`; `T037` e `T038` em paralelo após implementação.
- **US4**: `T039` (`MuscleVolumeChart`) e `T041` (`@media print`) em paralelo.
- **US5**: `T044` (`MappingsService`) e `T046` (`MappingModal`) em paralelo.

---

## Parallel Example: User Story 2

```text
# Rodar em paralelo (arquivos e módulos independentes):
- T025 [P] [US2] StorageService (S3 presigned + local adapter) em apps/api/src/storage/storage.service.ts
- T026 [P] [US2] VisionService (@google/genai gemini-3-flash-preview + backoff) em apps/api/src/vision/vision.service.ts
- T030 [P] [US2] Step2Upload UI em apps/web/src/steps/Step2Upload.tsx
```

---

## Implementation Strategy

### Incremental Delivery (Recomendada)

1. **Entrega 0 — MVP Estático Imediato (Phase 1, `T006`)**: `mvp/index.html` funcional no navegador sem necessidade de backend/banco para validação imediata com treinadores.
2. **Entrega 1 — Núcleo de Produção MVP (`Phase 1` + `Phase 2` + `US1` + `US2` + `US3`)**: Alunos, upload S3/local, transcrição server-side com Gemini 3 Flash / demo offline e Revisão Obrigatória com persistência auditável no PostgreSQL.
3. **Entrega 2 — Inteligência Visual e Exportação (`US4`)**: Dashboard completo com 4 KPIs, gráfico alternável por métrica, cópia de resumo e impressão/PDF limpa.
4. **Entrega 3 — Customização Contínua e Hardening (`US5` + `Phase 8`)**: Gestão completa do dicionário muscular, auditoria de segurança e validação final do `quickstart.md`.

## Notes

- Tarefas marcadas com `[P]` atuam em arquivos distintos e não bloqueiam umas às outras.
- Toda tarefa de `US1`–`US5` referencia explicitamente o caminho de arquivo e as restrições de `data-model.md` / `contracts/`.
- O fluxo offline (`/api/v1/transcriptions/demo` + `STORAGE_DRIVER=local`) permite validar toda a suíte mesmo sem `GEMINI_API_KEY` ou bucket S3 externo configurado.
