---

description: "Lista de tarefas ordenada por dependências para implementação do Provedor de IA Local (Ollama) e Benchmark Comparativo de Modelos (002-local-ai-provider)"
---

# Tasks: Provedor de IA Local e Comparativo de Desempenho de Modelos (VoluMetric)

**Input**: Design documents from `/specs/002-local-ai-provider/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/local-ai-openapi.yaml`, `quickstart.md`

**Tests**: Testes unitários, de integração de API e de UI React incluídos conforme portões da Constituição.

**Organization**: Tarefas organizadas por fase e história de usuário (`US1`–`US4`) para entrega incremental e testável.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos distintos, sem dependência de tarefa incompleta)
- **[Story]**: História de usuário correspondente (`[US1]` a `[US4]`) — obrigatório apenas nas fases de histórias de usuário

---

## Phase 1: Setup (Shared Infrastructure & Dependencies)

**Purpose**: Adição da dependência de OCR local (`tesseract.js`), variáveis de ambiente do Ollama e regras de ignore para cache local de OCR.

- [X] T001 Add `tesseract.js` dependency to `apps/api/package.json` and install workspace dependencies via `package.json`
- [X] T002 [P] Add `OLLAMA_BASE_URL` (default `http://127.0.0.1:11434`) and `OLLAMA_TIMEOUT_MS` (default `120000`, range `5000..600000`) to `apps/api/.env.example` and `apps/api/src/config/env.ts`
- [X] T003 [P] Add `.local-ocr-cache/` pattern to `.gitignore` and `.dockerignore`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Constantes, schemas Zod, classificador de modelos locais, sanitizador JSON e rubrica de pontuação `0–100` em `@volumetric/shared`, além da migração `0002_ai_provider_preferences.sql` e execução ordenada de migrações SQL no backend.

**⚠️ CRITICAL**: Nenhuma história de usuário pode iniciar antes da conclusão desta fase.

- [X] T004 Add `BENCHMARK_REFERENCE_CASE` (texto fiel da Estrutura Imagem 1 e Execução Imagem 2 pareado ao gabarito de 13 exercícios) in `packages/shared/src/constants.ts`
- [X] T005 [P] Add Zod schemas for `AiProviderType` (`cloud|local`), `ExtractionMode` (`vision|hybrid-ocr|text`), `ModelSuitability` (`recommended|compatible|not_recommended`), `UpdateAiProviderPreferenceSchema` (`timeoutMs` `5000..600000`), `StartBenchmarkSchema` (`models` `1..10`, `inputMode` `reference|images|text`), and backward-compatible `AnalyzeTranscriptionSchema` v2 (`provider?`, `localModel?`, `rawStructureText?`, `rawExecutionText?`, requiring at least one image key or one text field) in `packages/shared/src/schemas.ts`
- [X] T006 [P] Implement `classifyLocalModel`, `sanitizeModelJsonText`, `scoreBenchmarkResult`, and `sortBenchmarkResults` in `packages/shared/src/local-ai.ts` and export via `packages/shared/src/index.ts`
- [X] T007 [P] Write Vitest unit tests covering `classifyLocalModel` (all 5 installed user models + future `vision` model), `sanitizeModelJsonText`, `scoreBenchmarkResult`, and `sortBenchmarkResults` in `packages/shared/tests/local-ai.spec.ts`
- [X] T008 Create migration `apps/api/src/database/migrations/0002_ai_provider_preferences.sql` (singleton table `ai_provider_preferences` with `id = 1`, `provider`, `default_local_model`, `timeout_ms`), map `aiProviderPreferences` in `apps/api/src/database/schema.ts`, and update `DatabaseService.runMigrations()` in `apps/api/src/database/database.service.ts` to execute all `.sql` migrations sorted by filename

**Checkpoint**: Fundação pronta — `@volumetric/shared` compilado/testado e migração `0002` aplicada em PostgreSQL/PGlite.

---

## Phase 3: User Story 1 - Seleção de IA Local e Transcrição sem Dependência de Nuvem (Priority: P1) 🎯 MVP

**Goal**: Permitir descobrir dinamicamente os modelos Ollama locais instalados, selecionar "IA Local" na Etapa 2 e transcrever treinos localmente mantendo a Revisão Obrigatória (Etapa 3) e a alternância de volta para "IA em Nuvem".

**Independent Test**: Selecionar aluno, alternar provedor para "IA Local", listar modelos locais descobertos, acionar transcrição local e verificar entrega de rascunho na Etapa 3 com zero persistência prematura no banco.

- [X] T009 [P] [US1] Implement `OllamaClient` (`checkStatus`, `listModels`, `showModel`, `chatStructured` using native Node 24 `fetch`, `format: VISION_JSON_SCHEMA`, `think: false`, `options: { temperature: 0.1, num_ctx: 8192 }`, `keep_alive`, and combined `AbortSignal`) in `apps/api/src/local-ai/ollama.client.ts`
- [X] T010 [US1] Implement `LocalAiService` (`getStatus`, `listModels` with concurrency `4` and `< 3s` timeout over `/api/show`, `getPreferences`, `updatePreferences`, and `transcribeWithLocalModel` handling `vision` and local modes) in `apps/api/src/local-ai/local-ai.service.ts`
- [X] T011 [US1] Implement `LocalAiController` (`GET /local-ai/status`, `GET /local-ai/models`, `GET /local-ai/preferences`, `PATCH /local-ai/preferences`) and `LocalAiModule`, registering it in `apps/api/src/app.module.ts`, in `apps/api/src/local-ai/local-ai.controller.ts` and `apps/api/src/local-ai/local-ai.module.ts`
- [X] T012 [US1] Extend `TranscriptionsService` and `TranscriptionsModule` to route `provider: 'cloud' | 'local'` (defaulting from `ai_provider_preferences`), attach audit envelope `{ provider, model, extractionMode, durationMs, rawOutput }` inside `rawAiResponse`, and preserve zero session writes before Step 3 in `apps/api/src/transcriptions/transcriptions.service.ts` and `apps/api/src/transcriptions/transcriptions.module.ts`
- [X] T013 [US1] Update frontend API client (`apps/web/src/api/client.ts`), `Step2Upload` (`apps/web/src/steps/Step2Upload.tsx`), and `apps/web/src/App.tsx` with Cloud vs Local AI provider toggle, dynamic Ollama model selector, refresh action, and online/offline status indicator

**Checkpoint**: User Story 1 funcional — alternância Nuvem/Local e transcrição local operando ponta a ponta até a Etapa 3.

---

## Phase 4: User Story 2 - Benchmark Comparativo Sequencial entre Modelos Locais (Priority: P1)

**Goal**: Executar benchmark sequencial (`keep_alive: 0` entre modelos) comparando os modelos locais instalados sobre o gabarito de referência (ou entrada própria), exibindo ranking por validade/pontuação/latência e permitindo eleger o modelo vencedor como padrão em 1 clique.

**Independent Test**: Abrir modal de Comparativo, selecionar 2+ modelos locais, rodar benchmark sequencial, conferir ordenação e pontuação `0–100`, testar cancelamento e clicar em "Usar como Padrão".

- [X] T014 [US2] Implement `BenchmarkService` (in-memory sequential execution queue with `AbortController`, `keep_alive: 0` unload between models, `startBenchmark`, `getBenchmark`, `cancelBenchmark`, scoring via `scoreBenchmarkResult`, and sorting via `sortBenchmarkResults`) in `apps/api/src/local-ai/benchmark.service.ts`
- [X] T015 [US2] Expose `POST /local-ai/benchmarks` (`202 Accepted`), `GET /local-ai/benchmarks/:runId`, and `POST /local-ai/benchmarks/:runId/cancel` in `apps/api/src/local-ai/local-ai.controller.ts` and register `BenchmarkService` in `apps/api/src/local-ai/local-ai.module.ts`
- [X] T016 [P] [US2] Implement `LocalModelBenchmarkModal` (model multi-select with suitability badges, `reference` vs `images`/`text` mode selector, live sequential progress bar, cancel button preserving partial results, ranked comparison table with score/latency/validity/errors, "Usar como Padrão" button, and "Abrir na Revisão" button) in `apps/web/src/components/LocalModelBenchmarkModal.tsx`
- [X] T017 [US2] Wire `LocalModelBenchmarkModal` trigger button ("Comparar Modelos Locais"), preference update persistence, and draft handoff to Step 3 in `apps/web/src/steps/Step2Upload.tsx` and `apps/web/src/App.tsx`

**Checkpoint**: User Story 2 funcional — benchmark comparativo sequencial operacional para testar todos os modelos locais instalados.

---

## Phase 5: User Story 3 - Modo Híbrido para Modelos Somente Texto e Alertas de Compatibilidade (Priority: P2)

**Goal**: Garantir funcionamento imediato com os 5 modelos textuais do usuário via OCR local (`tesseract.js` `por+eng`) ou texto colado diretamente, exibindo alertas claros para modelos incompatíveis (`MistralRP`, `mistralDAN`) e suporte automático a `Visão Direta` quando houver modelo multimodal.

**Independent Test**: Selecionar modelo somente texto, enviar imagens (modo `hybrid-ocr`) e testar campo de texto colado (modo `text`), confirmando também os selos de alerta em `MistralRP` e `mistralDAN`.

- [X] T018 [P] [US3] Implement `LocalOcrService` using `tesseract.js` (`por+eng`, `.local-ocr-cache/` local cache) extracting text from image buffers with `< 15` chars guard raising `422 OCR_INSUFFICIENT_TEXT` in `apps/api/src/local-ai/local-ocr.service.ts`
- [X] T019 [US3] Integrate `LocalOcrService` (`hybrid-ocr`) and pasted text inputs (`rawStructureText` / `rawExecutionText`, mode `text`) into `LocalAiService.transcribeWithLocalModel` and `BenchmarkService` in `apps/api/src/local-ai/local-ai.service.ts` and `apps/api/src/local-ai/benchmark.service.ts`
- [X] T020 [P] [US3] Add optional pasted workout text inputs (Estrutura / Execução) and suitability warning badges (`Recomendado`, `Compatível`, `Não Recomendado` with `suitabilityReason`) for Local AI mode in `apps/web/src/steps/Step2Upload.tsx`

**Checkpoint**: User Story 3 funcional — modelos textuais operam tanto via captura de imagem (`hybrid-ocr`) quanto por texto colado (`text`), com alertas de adequação claros.

---

## Phase 6: User Story 4 - Resiliência, Cancelamento e Auditoria por Provedor/Modelo (Priority: P3)

**Goal**: Garantir tratamento robusto de Ollama offline (`503`), timeout (`504`) e JSON inválido (`422`), exibição de badge de auditoria na Revisão (Etapa 3), preservação do estado em erro e cobertura completa de testes de integração API e UI React.

**Independent Test**: Simular Ollama offline, timeout e saída fora do schema, validar preservação do aluno/imagens na tela e confirmar registro de provedor/modelo/modo em `workout_sessions.raw_ai_response`.

- [X] T021 [US4] Ensure clean `503` (Ollama offline), `504` (timeout), and `422` (invalid JSON) error mapping in `apps/api/src/local-ai/local-ai.service.ts`, display provider/model/extractionMode badge in `apps/web/src/steps/Step3Review.tsx`, and preserve student/staged images on failure in `apps/web/src/App.tsx`
- [X] T022 [P] [US4] Write API integration tests covering `/local-ai/status`, `/local-ai/models` classification, `/local-ai/preferences`, `/transcriptions/analyze` local (`vision`, `hybrid-ocr`, `text`, `503`/`504`/`422`, zero DB writes), `raw_ai_response` audit envelope on saved session, and sequential `/local-ai/benchmarks` + cancellation in `apps/api/test/local-ai.integration.spec.ts`
- [X] T023 [P] [US4] Write Vitest React UI tests covering Cloud/Local provider toggle, suitability warning badges, pasted workout text inputs, and `LocalModelBenchmarkModal` ranking + "Usar como Padrão" in `apps/web/tests/local-ai-ui.spec.tsx`

**Checkpoint**: Todas as 4 histórias (`US1`–`US4`) completas e testadas com cobertura automatizada.

---

## Phase 7: Polish, Full Verification & Live Ollama Benchmark

**Purpose**: Garantir build/typecheck/suíte completa verde sem regressões na feature `001`, executar benchmark real sequencial nos 5 modelos Ollama instalados no PC do usuário e documentar os resultados no `README.md`.

- [X] T024 Run full monorepo `npm run build`, `npm run typecheck`, and `npm test` across `packages/shared`, `apps/api`, and `apps/web` verifying zero regressions
- [X] T025 Implement and run live sequential benchmark runner against `http://127.0.0.1:11434` comparing all installed user Ollama models (`apps/api/src/local-ai/run-live-benchmark.ts`)
- [X] T026 [P] Update `README.md` with Local AI (Ollama) setup, `OLLAMA_BASE_URL` / `OLLAMA_TIMEOUT_MS`, benchmark modal documentation, and empirical benchmark summary

---

## Dependencies & Execution Order

- **Phase 1 (Setup)**: Imediata (`T001`–`T003`).
- **Phase 2 (Foundational)**: Depende da Phase 1; `T004`–`T008` bloqueiam todas as histórias `US1`–`US4`.
- **Phase 3 (`US1`)**: Depende da Phase 2 (`T009` → `T010` → `T011`/`T012` → `T013`).
- **Phase 4 (`US2`)**: Depende de `T009`–`T011` (`T014` → `T015`, paralelo com `T016`, integrando em `T017`).
- **Phase 5 (`US3`)**: Depende de `T010` (`T018` paralelo com `T020`, integrando em `T019`).
- **Phase 6 (`US4`)**: Depende de `T013`, `T017`, `T019` (`T021` + `T022`/`T023` em paralelo).
- **Phase 7 (Polish)**: Depende de todas as fases anteriores (`T024` → `T025`, `T026`).
