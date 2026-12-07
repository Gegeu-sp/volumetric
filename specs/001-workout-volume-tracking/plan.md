# Implementation Plan: Gestão de Alunos e Quantificação de Volume de Treino (VoluMetric)

**Branch**: `001-workout-volume-tracking` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-workout-volume-tracking/spec.md`

## Summary

O **VoluMetric** entrega uma plataforma em 4 etapas guiadas (**Aluno → Imagens → Revisão Obrigatória → Dashboard de Volume**) para interpretar capturas de tela complementares de sistemas de academia (Imagem 1: estrutura de exercícios; Imagem 2: ciclos/séries/repetições/cargas), cruzar dados via LLM multimodal (`gemini-3-flash-preview` com JSON Schema estrito), aplicar dicionário personalizável de segmentos musculares e quantificar deterministicamente séries, repetições totais e tonelagem.

Seguindo o Princípio VI da Constituição (**Evolução Incremental MVP → Produção**), o plano organiza duas entregas convergentes com o mesmo domínio determinístico:
1. **Fase A (MVP Estático Zero-Atrito)**: SPA autocontida em `mvp/index.html` (HTML/JS puro + Tailwind CSS + Chart.js + `localStorage`) com modo demonstrativo offline fiel às capturas de referência e fluxo manual completo.
2. **Fase B (Arquitetura Completa de Produção)**: monorepo npm workspaces com núcleo compartilhado `@volumetric/shared`, frontend **React 19 + Vite + TypeScript + Tailwind + Chart.js** (`apps/web`), backend **NestJS 11 + TypeScript** (`apps/api` — escolhido sobre FastAPI para unificar TypeScript ponta a ponta e reutilizar o runtime `Node.js v24` disponível), **PostgreSQL 16 + Drizzle ORM + migrações SQL nativas** (colunas `GENERATED ALWAYS AS ... STORED`, `JSONB` para auditoria `raw_ai_response`, índices e `ON DELETE CASCADE`), armazenamento privado **S3-compatível** via URLs pré-assinadas (com driver local para dev) e integração server-side ao **`gemini-3-flash-preview`** via `@google/genai` com backoff exponencial.

## Technical Context

**Language/Version**: TypeScript 5.7 (Node.js 24 LTS para API/Shared e ES2022/Browser para Web/MVP)
**Primary Dependencies**:
- Backend (`apps/api`): NestJS 11, `@google/genai`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `drizzle-orm`, `pg`, `zod`, `helmet`
- Frontend (`apps/web`): React 19, Vite 6, Tailwind CSS 4, `chart.js`, `react-chartjs-2`, `lucide-react`
- Shared (`packages/shared`): Zod (schemas compartilhados e motor puro de cálculo/mapeamento)
- MVP (`mvp/`): HTML5/Vanilla JS, Tailwind CSS CDN, Chart.js 4.4.1, Lucide CDN
**Storage**: PostgreSQL 16 (`students`, `exercise_muscle_mappings`, `workout_sessions`, `workout_exercises`) + Bucket S3-compatível (AWS S3, Cloudflare R2, GCS ou MinIO; adaptador `local` em dev) + `localStorage` no MVP estático
**Testing**: Vitest (unitário, componentes React e contratos JSON Schema com Ajv), Supertest (integração REST contra PostgreSQL), smoke/E2E checklist do MVP
**Target Platform**: Navegadores modernos (desktop/tablet/mobile com suporte a impressão/PDF) e servidores Linux/Docker para API + Postgres
**Project Type**: Aplicação Web SPA + API REST + Pacote de Domínio Compartilhado + MVP Estático
**Performance Goals**:
- Prévia de revisão e recálculo de KPIs/gráficos no cliente em `< 50ms` para fichas de até 50 exercícios
- Endpoints CRUD/Histórico `< 200ms` p95
- Fluxo completo do treinador (seleção → upload → revisão → dashboard) em `< 3 min` (`SC-001`) e reabertura/exportação do histórico em `< 10s` (`SC-006`)
**Constraints**:
- Revisão humana obrigatória antes de persistir qualquer sessão extraída por IA (Princípio I)
- Zero chaves de API ou segredos expostos no cliente em produção (Princípio VI)
- Máximo de 10 MB por imagem (`image/png`, `image/jpeg`, `image/webp`) e URLs pré-assinadas com expiração controlada
- Localização estrita `pt-BR` (`DD/MM/AAAA`, formatação decimal local, 12 segmentos musculares canônicos)
- Sem Python/Docker pré-instalados na estação atual: fluxo local deve funcionar com Node.js 24 + driver `local` ou PostgreSQL/MinIO opcionais via Docker Compose
**Scale/Scope**: 1 aplicação web em 4 etapas + 3 modais, 11 endpoints REST `/api/v1`, 4 tabelas PostgreSQL com colunas geradas e 3 índices dedicados, suportando milhares de alunos e sessões históricas por instância

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pré-Design Gate (Antes da Fase 0)

| Princípio | Critério de Conformidade | Status |
| :--- | :--- | :--- |
| **I. Revisão Humana Obrigatória** | `/transcriptions/analyze` e `/demo` retornam apenas rascunho efêmero; persistência ocorre somente via `POST /students/:id/sessions` a partir da Etapa 3, com conferência visual e fallback manual | PASS |
| **II. Contrato Estruturado e Visão** | Uso de `gemini-3-flash-preview` com JSON Schema (`contracts/vision-transcription.schema.json`), cruzamento de 2 imagens, persistência de `raw_ai_response` (`JSONB`) e retry exponencial | PASS |
| **III. Quantificação Determinística** | `packages/shared` calcula séries, reps, tonelagem (`load_kg <= 0` ou `null` → `0`) e exclusão de não selecionados; PostgreSQL mantém `total_reps` e `tonnage_kg` como `GENERATED ALWAYS AS ... STORED` | PASS |
| **IV. Mapeamento Muscular e Taxonomia** | 12 grupos canônicos validados em schema/DB (`CHECK`), resolução prioritária por `exercise_muscle_mappings` case-insensitive e aprendizado opcional no salvamento | PASS |
| **V. Integridade Relacional e 4 Etapas** | `student_code` único case-insensitive, `ON DELETE CASCADE`, guardas entre etapas 1→2→3→4, Dashboard com KPIs, gráfico alternável e exportação/impressão | PASS |
| **VI. Evolução Incremental e Segurança** | `mvp/index.html` (sem segredos embutidos) + arquitetura de produção com `GEMINI_API_KEY` apenas no servidor, S3 pré-assinado e escape/sanitização XSS | PASS |

### Pós-Design Gate (Após Fase 1: `research.md`, `data-model.md`, `contracts/*`, `quickstart.md`)

| Verificação Pós-Design | Evidência nos Artefatos de Fase 1 | Status |
| :--- | :--- | :--- |
| DDL PostgreSQL preserva todas as tabelas, tipos, `GENERATED ALWAYS AS ... STORED`, `JSONB`, `ON DELETE CASCADE` e os 3 índices da Constituição | Verificado em `data-model.md` §2 | PASS |
| Contrato JSON da IA inclui `metadata` completo e todos os campos de `exercises[]` + taxonomia de 12 segmentos | Verificado em `contracts/vision-transcription.schema.json` | PASS |
| Endpoints REST separam geração de rascunho (`/transcriptions/*`) de salvamento revisado (`/students/{id}/sessions`) e protegem uploads S3 | Verificado em `contracts/openapi.yaml` | PASS |
| Estratégia de testes cobre núcleo determinístico, contrato JSON Schema, fluxo offline e integração DB | Verificado em `research.md` §R-08 e `quickstart.md` §3.2 | PASS |

## Project Structure

### Documentation (this feature)

```text
specs/001-workout-volume-tracking/
├── plan.md                                      # Este plano técnico (/speckit-plan)
├── research.md                                  # Decisões arquiteturais (Fase 0)
├── data-model.md                                # Modelo ER, DDL PostgreSQL e invariantes (Fase 1)
├── quickstart.md                                # Guia de validação MVP e Produção (Fase 1)
├── contracts/
│   ├── openapi.yaml                             # Contrato REST /api/v1 (Fase 1)
│   └── vision-transcription.schema.json         # JSON Schema do Gemini 3 Flash (Fase 1)
└── tasks.md                                     # Lista de tarefas (/speckit-tasks — Fase 2)
```

### Source Code (repository root)

```text
mvp/
└── index.html                                   # Fase A: SPA estática (HTML/JS + Tailwind + Chart.js + localStorage)

packages/
└── shared/
    ├── package.json
    ├── tsconfig.json
    ├── src/
    │   ├── constants.ts                         # 12 segmentos canônicos, 4 tipos, 28 regras padrão, cores e fixture demo
    │   ├── schemas.ts                           # Schemas Zod (aluno, sessão, exercício, mapeamento, contrato IA)
    │   ├── metrics.ts                           # calculateWorkoutMetrics() e formatadores determinísticos
    │   ├── mapping.ts                           # matchMuscleGroup() e normalizeExerciseType()
    │   └── index.ts
    └── tests/
        ├── metrics.spec.ts
        ├── mapping.spec.ts
        └── vision-contract.spec.ts

apps/
├── api/                                         # Fase B: Backend NestJS 11 + TypeScript
│   ├── package.json
│   ├── tsconfig.json
│   ├── drizzle.config.ts
│   ├── .env.example
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── config/                              # Validação de env (DATABASE_URL, S3_*, GEMINI_API_KEY, STORAGE_DRIVER)
│   │   ├── database/
│   │   │   ├── schema.ts                        # Mapeamento Drizzle das 4 tabelas PostgreSQL
│   │   │   ├── migrations/                      # SQL explícito com GENERATED STORED, JSONB e índices
│   │   │   └── seed.ts                          # Seed dos 28 mapeamentos iniciais e aluno de referência opcional
│   │   ├── storage/                             # StorageProvider (S3 pre-signed URLs + adaptador local)
│   │   ├── vision/                              # Integração @google/genai (gemini-3-flash-preview + backoff exponencial)
│   │   ├── students/                            # CRUD de alunos + busca + unicidade case-insensitive
│   │   ├── mappings/                            # CRUD de exercise_muscle_mappings
│   │   ├── transcriptions/                      # /uploads/presign, /transcriptions/analyze, /transcriptions/demo
│   │   └── sessions/                            # Listagem histórica, transação de salvamento revisado, detalhe e exclusão
│   └── test/
│       └── api.integration.spec.ts
│
└── web/                                         # Fase B: Frontend React 19 + Vite + TypeScript
    ├── package.json
    ├── tsconfig.json
    ├── index.html
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx
    │   ├── api/                                 # Cliente HTTP tipado para /api/v1 + upload direto S3 PUT
    │   ├── state/                               # Gerenciamento de estado das 4 etapas + guardas de navegação
    │   ├── components/
    │   │   ├── StepperHeader.tsx
    │   │   ├── StudentModal.tsx
    │   │   ├── MappingModal.tsx
    │   │   └── ConfirmModal.tsx
    │   └── steps/
    │       ├── Step1Students.tsx                # Lista, busca, painel do aluno e histórico
    │       ├── Step2Upload.tsx                  # Dropzones 1 e 2, ciclo, opção aquecimento, demo/manual
    │       ├── Step3Review.tsx                  # Tabela editável, conferência de imagens, prévia em tempo real
    │       └── Step4Dashboard.tsx               # KPIs, gráfico Chart.js alternável, tabelas, cópia e @media print
    └── tests/
        └── review-and-dashboard.spec.tsx

infra/
└── docker-compose.yml                           # PostgreSQL 16 + MinIO (S3 local) + criação automática do bucket

package.json                                     # Workspaces npm (packages/shared, apps/api, apps/web)
```

**Structure Decision**: Adotamos um monorepo npm workspaces (`packages/shared`, `apps/api`, `apps/web`) acompanhado de `mvp/index.html` e `infra/docker-compose.yml`. Essa estrutura preserva o MVP estático sem build para validação imediata e garante que a versão de produção compartilhe exatamente as mesmas regras determinísticas de volume e mapeamento entre cliente e servidor.

## Phased Delivery Strategy

1. **Fase A — MVP Estático (`mvp/index.html`)**: Entrega imediata da jornada completa de 4 etapas em arquivo único com Tailwind CSS, Chart.js, Lucide, `localStorage`, correção de segurança (remoção de chave hardcoded em favor de configuração opcional em sessão/proxy) e cobertura total do modo demo e fluxo manual.
2. **Fase B.1 — Domínio Compartilhado & Contratos (`packages/shared`)**: Implementação das constantes, schemas Zod, motor determinístico `calculateWorkoutMetrics`, motor de mapeamento `matchMuscleGroup` e suíte de testes unitários + validação de contrato `vision-transcription.schema.json`.
3. **Fase B.2 — Backend de Produção (`apps/api` + `infra/docker-compose.yml`)**: Migrações PostgreSQL 16 com colunas geradas, módulos NestJS (`students`, `mappings`, `storage`, `vision`, `transcriptions`, `sessions`), integração `@google/genai` (`gemini-3-flash-preview`) com retry exponencial, armazenamento S3-compatível com URLs pré-assinadas e testes de integração.
4. **Fase B.3 — Frontend de Produção (`apps/web`)**: Aplicação React + TypeScript + Tailwind + Chart.js consumindo `/api/v1` e `@volumetric/shared`, preservando 100% da ergonomia das 4 etapas, conferência via URL pré-assinada e impressão limpa.

## Complexity Tracking

| Violation / Structural Choice | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| Monorepo com `packages/shared` além de `apps/api` e `apps/web` | Garante `SC-002` (zero divergência numérica entre prévia da Revisão no cliente e gravação no servidor) e centraliza o JSON Schema | Duplicar cálculo de volume e dicionário padrão no frontend e backend geraria risco de dessincronização |
| Manter `mvp/index.html` separado de `apps/web` | Atende ao Princípio VI (prototipação zero-atrito sem Node/DB) enquanto `apps/web` evolui como SPA de produção integrada à API | Substituir o MVP diretamente por React+API impediria validação instantânea em navegador sem servidor; descartar `apps/web` impediria segurança e persistência multiusuário |
| Drizzle ORM + migrações SQL explícitas em vez de ORM puramente declarativo | Preserva literalmente `GENERATED ALWAYS AS (...) STORED`, `JSONB`, `UUID DEFAULT gen_random_uuid()` e índices funcionais case-insensitive definidos na Constituição | ORMs que não geram nativamente colunas computadas exigiriam triggers ou recálculo fora do banco, contrariando o schema canônico |
