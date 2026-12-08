# Implementation Plan: Leitura Visual Resiliente e Contabilização de Volume Multi-Ciclo

**Branch**: `003-multi-cycle-volume-vision` | **Date**: 2026-12-08 | **Spec**: [spec.md](file:///c:/Users/MUSCULA%C3%87%C3%83O/Documents/Artigos/volumetric/specs/003-multi-cycle-volume-vision/spec.md)
**Input**: Feature specification from `/specs/003-multi-cycle-volume-vision/spec.md`

## Summary

Corrigir o erro de geração/validação JSON ao enviar **2 imagens** no provedor local (`qwen2.5vl:3b`) — ampliando `num_ctx` para `12288`, habilitando `num_predict: 4096`, adicionando fallback automático para `format: 'json'` e coerção prévia resiliente (`coerceRawVisionPayload`) — e evoluir toda a pipeline (contratos `@volumetric/shared`, extração visual Cloud/Local, persistência PostgreSQL/Drizzle com `workout_exercise_cycles`, Revisão Obrigatória Etapa 3 e Dashboard Etapa 4) para detectar todos os ciclos presentes na **Imagem 2** e contabilizar deterministicamente o **volume acumulado multi-ciclo** mantendo compatibilidade retroativa com fichas de ciclo único.

## Technical Context

**Language/Version**: TypeScript 5.7 (Node.js 24, React 19, Vite 6, NestJS 11)
**Primary Dependencies**: `@volumetric/shared` (Zod, Vitest), `apps/api` (NestJS 11, Drizzle ORM, `@electric-sql/pglite`, `@google/genai`, `tesseract.js`), `apps/web` (React 19, Tailwind CSS 4, Chart.js, Lucide)
**Storage**: PostgreSQL 16 (ou `pglite://.local-db` embarcado) + bucket S3-compatível / storage local
**Testing**: Vitest (`packages/shared`, `apps/api` com `PGlite` in-memory + `dispatchRequest`, `apps/web` com Testing Library)
**Target Platform**: Windows / Linux Web SPA + API REST + Ollama local (`http://127.0.0.1:11434`)
**Project Type**: Monorepo npm workspaces (`packages/shared`, `apps/api`, `apps/web`)
**Performance Goals**: Transcrição de 2 imagens no `qwen2.5vl:3b` dentro do timeout padrão de `300000 ms`; recálculo instantâneo na Etapa 3/Etapa 4 (< 16ms)
**Constraints**: Revisão Humana Obrigatória antes da gravação; cálculos determinísticos exclusivamente fora da camada de visão; compatibilidade 100% com histórico legado de 1 ciclo
**Scale/Scope**: 1 ficha com até ~30 exercícios e 1–8 ciclos por sessão

## Constitution Check

*GATE: Checked against `.specify/memory/constitution.md` (v1.1.0):*
- **I. Revisão Humana Obrigatória**: PASS — Nenhum dado multi-ciclo é persistido em `POST /transcriptions/analyze`; o usuário revisa exercícios e ciclos na Etapa 3 antes do salvamento.
- **II. Contrato JSON Estrito & Visão Desacoplada**: PASS — Todos os retornos (schema estrito ou fallback `format: 'json'`) passam por sanitização, coerção tipada e `VisionTranscriptionSchema` em `@volumetric/shared`. Provedor local mantém zero dependência externa.
- **III. Quantificação Determinística**: PASS — Séries, repetições e tonelagem por ciclo e acumulados são calculados exclusivamente por `calculateWorkoutMetrics` e colunas geradas PostgreSQL (`total_reps`, `tonnage_kg`).
- **IV. Integridade Relacional e Auditoria**: PASS — Sessões multi-ciclo gravam `raw_ai_response` (`JSONB`), `cycles_json` e linhas relacionais em `workout_exercise_cycles` dentro de transação atômica com `ON DELETE CASCADE`.
- **V. Flexibilidade de Mapeamento Muscular**: PASS — Dicionário muscular (`exercise_muscle_mappings`) é aplicado antes da Etapa 3 e aprendido opcionalmente ao confirmar salvamento.

## Project Structure

### Documentation (this feature)

```text
specs/003-multi-cycle-volume-vision/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── multi-cycle-openapi.yaml
├── checklists/
│   └── requirements.md
└── tasks.md
```

### Source Code Changes

```text
packages/shared/src/
├── constants.ts           # CYCLE_RULES com 'all' + DEMO_MULTI_CYCLES
├── schemas.ts             # Schemas opcionais multi-ciclo + tipos exportados
├── metrics.ts             # calculateExerciseTotalVolume + calculateWorkoutMetrics multi-ciclo
├── local-ai.ts            # coerceRawVisionPayload + sanitização tolerante
└── index.ts               # Re-exports

apps/api/src/
├── database/
│   ├── migrations/0003_multi_cycle_volume.sql
│   └── schema.ts
├── local-ai/
│   ├── ollama.client.ts   # num_ctx 12288/8192/4096, num_predict 4096, formatMode
│   └── local-ai.service.ts# Prompt multi-ciclo + retry format:'json'
├── vision/
│   └── vision.service.ts  # Schema Gemini multi-ciclo + validateSanitizedVisionPayload
├── transcriptions/
│   └── transcriptions.service.ts # Ciclo 'all', preenchimento de ciclos e demo multi-ciclo
└── sessions/
    └── sessions.service.ts       # Persistência e leitura de workout_exercise_cycles

apps/web/src/
├── api/client.ts
├── state/workflow.tsx
├── App.tsx
├── steps/
│   ├── Step2Upload.tsx
│   ├── Step3Review.tsx
│   └── Step4Dashboard.tsx
```

## Complexity Tracking

Sem desvios ou violações constitucionais. Todas as extensões de schema e DTO mantêm campos multi-ciclo opcionais para compatibilidade retroativa com a suíte `001` e `002`.
