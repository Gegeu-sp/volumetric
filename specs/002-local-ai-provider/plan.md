# Implementation Plan: Provedor de IA Local e Comparativo de Desempenho de Modelos (VoluMetric)

**Branch**: `002-local-ai-provider` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-local-ai-provider/spec.md`

## Summary

A funcionalidade **`002-local-ai-provider`** estende o VoluMetric para descobrir, classificar, executar e comparar modelos de IA hospedados localmente via **Ollama** (`http://127.0.0.1:11434`), respondendo diretamente à necessidade prática de avaliar os 5 modelos já instalados no PC do usuário (`srchmnmichael/qwen3.5-9B-uncensored:latest`, `qwen2.5:3b`, `mistral:7b`, `moophlo/MistralRP-Noromaid-uncensored-Mistral-7B-GGUF:latest` e `GandalfBaum/mistralDAN:latest`).

Como a inspeção via `ollama show` comprovou que todos os 5 modelos atuais são **somente texto** (`completion` / `tools` / `thinking`, sem `vision` nativo), a arquitetura implementa:
1. **Cliente Ollama Nativo** (`apps/api/src/local-ai/ollama.client.ts`): usa `fetch` do Node.js 24 para listar (`/api/tags`), inspecionar capacidades e *system prompts* (`/api/show`), forçar Structured Outputs (`format: JSON_SCHEMA`), desativar blocos longos de pensamento (`think: false`), aplicar timeouts via `AbortSignal` e descarregar VRAM entre rodadas (`keep_alive: 0`).
2. **Modo Híbrido Local + Visão Direta Automática**: modelos multimodais recebem imagens diretamente (`vision`); modelos somente texto recebem texto extraído localmente das imagens via **`tesseract.js`** (`por+eng`, sem tráfego externo) ou texto colado pelo treinador (`hybrid-ocr` / `text`).
3. **Motor de Benchmark Sequencial (`0–100`)**: avalia os modelos selecionados um por vez contra o gabarito de referência (ou entrada personalizada), mede latência, valida estritamente o JSON Schema canônico, permite cancelamento e elege o vencedor para definição em 1 clique como modelo padrão.
4. **Persistência & Auditoria**: adiciona a migração `0002_ai_provider_preferences.sql` (`ai_provider_preferences`) e registra `provider`, `model`, `extractionMode` e `durationMs` dentro de `workout_sessions.raw_ai_response` (`JSONB`).

## Technical Context

**Language/Version**: TypeScript 5.7 (Node.js 24 LTS no backend/shared e React 19 / Vite 6 no frontend)
**Primary Dependencies**:
- Novas dependências: `tesseract.js` em `apps/api` (OCR local em WASM/JS para modelos textuais, idiomas `por+eng`); zero novo pacote necessário para Ollama (HTTP nativo via `fetch` do Node.js 24)
- Existentes: NestJS 11, Drizzle ORM, `pg` / `@electric-sql/pglite`, Zod, React 19, Tailwind CSS 4, Lucide React, `@volumetric/shared`, Vitest
**Storage**: PostgreSQL 16 (`0002_ai_provider_preferences.sql` adicionando `ai_provider_preferences` + reutilização de `workout_sessions.raw_ai_response` `JSONB`); cache local de OCR em `.local-ocr-cache/`; estado de execuções de benchmark em memória no servidor
**Testing**: Vitest (testes unitários de pontuação/classificação/sanitização em `packages/shared`; testes de integração de API com mocks de `OllamaClient` e `LocalOcrService` + `pglite://memory` em `apps/api`; testes de UI React Testing Library em `apps/web`)
**Target Platform**: Estação Windows/Linux local com Ollama (`http://127.0.0.1:11434`) e servidores Linux/Docker da arquitetura VoluMetric
**Project Type**: Extensão incremental sobre o monorepo VoluMetric existente (`packages/shared`, `apps/api`, `apps/web`)
**Performance Goals**:
- Descoberta e classificação de modelos locais (`GET /api/v1/local-ai/models`) em `< 3s` (`SC-001`)
- Execução sequencial de benchmark sem disputa de RAM/VRAM entre modelos (`keep_alive: 0` por modelo)
- Feedback claro e não destrutivo quando Ollama offline ou timeout em `< 5s` para erro de conexão (`SC-005`)
**Constraints**:
- Privacidade local estrita (`SC-004`): no provedor `local`, nenhuma imagem nem texto de ficha é enviado a APIs externas em nuvem
- Revisão Humana Obrigatória mantida integralmente (`SC-003`): transcrições locais e resultados de benchmark nunca gravam sessões sem confirmação na Etapa 3
- Compatibilidade total com os 5 modelos textuais já instalados e suporte automático futuro a modelos `vision` locais
- Timeout configurável (`5.000 ms` a `600.000 ms`, padrão `120.000 ms`) e cancelamento explícito via `AbortController`
**Scale/Scope**: 7 novos endpoints em `/api/v1/local-ai/*` + extensão retrocompatível de `POST /api/v1/transcriptions/analyze`; 1 tabela singleton adicional (`ai_provider_preferences`); seletor de provedor/texto + modal de Benchmark Comparativo na Etapa 2 de `apps/web`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pré-Design Gate (Antes da Fase 0)

| Princípio | Avaliação para `002-local-ai-provider` | Status |
| :--- | :--- | :--- |
| **I. Revisão Humana Obrigatória** | Preservado integralmente: transcrições locais (`/transcriptions/analyze` com `provider='local'`) e testes de benchmark nunca persistem sessões antes da validação na Etapa 3 | PASS |
| **II. Contrato Estruturado e Visão** | Emenda `v1.1.0` aplicada: autoriza Ollama local (`vision` direto ou modo híbrido OCR local + LLM local) sob o mesmo `VisionTranscriptionSchema`, mantendo privacidade local, timeouts/cancelamento e auditoria `raw_ai_response` (`JSONB`) | PASS (Emenda v1.1.0 aplicada) |
| **III. Quantificação Determinística** | Preservado: todo cálculo de volume continua exclusivo de `@volumetric/shared` e PostgreSQL após a Etapa 3 | PASS |
| **IV. Mapeamento Muscular e Taxonomia** | Preservado: o resultado de modelos locais passa exatamente pelo `matchMuscleGroup` com prioridade de `exercise_muscle_mappings` e taxonomia de 12 grupos | PASS |
| **V. Integridade Relacional e 4 Etapas** | Preservado: provedor local e benchmark integram-se à Etapa 2 mantendo todas as guardas 1→2→3→4 e integridade referencial | PASS |
| **VI. Evolução Incremental e Segurança** | Preservado: nenhuma credencial no cliente, 100% privacidade offline no modo local (`SC-004`), sanitização defensiva de saída JSON e URLs configuráveis apenas no servidor | PASS |

### Pós-Design Gate (Após Fase 1: `research.md`, `data-model.md`, `local-ai-openapi.yaml`, `quickstart.md`)

| Verificação Pós-Design | Evidência nos Artefatos de Fase 1 | Status |
| :--- | :--- | :--- |
| Contrato estruturado único mantido entre nuvem e local (`VisionTranscriptionSchema`) | Verificado em `research.md` §R-04 e `local-ai-openapi.yaml` | PASS |
| Auditoria de provedor/modelo/modo registrada em `workout_sessions.raw_ai_response` sem quebrar tabelas da `001` | Verificado em `data-model.md` §1–§2 | PASS |
| Execução sequencial segura com `keep_alive: 0` e cancelamento limpo via `AbortController` | Verificado em `research.md` §R-05 e `data-model.md` §5 | PASS |
| Emenda `v1.1.0` ao Princípio II claramente delimitada e documentada para aprovação antes da implementação | Verificado em `research.md` §R-07 e Complexity Tracking abaixo | PASS (pendente emenda `/speckit-constitution`) |

## Project Structure

### Documentation (this feature)

```text
specs/002-local-ai-provider/
├── plan.md                                      # Este plano técnico (/speckit-plan)
├── research.md                                  # Decisões Ollama, OCR híbrido e benchmark (Fase 0)
├── data-model.md                                # Migração 0002, rubrica 0–100 e estado do benchmark (Fase 1)
├── quickstart.md                                # Cenários de validação com Ollama local (Fase 1)
├── contracts/
│   └── local-ai-openapi.yaml                    # Contrato REST /api/v1/local-ai/* e extensão analyze (Fase 1)
└── tasks.md                                     # Lista de tarefas (/speckit-tasks — Fase 2)
```

### Source Code (repository root — deltas sobre o monorepo existente)

```text
packages/shared/
├── src/
│   ├── constants.ts                             # BENCHMARK_REFERENCE_CASE (gabarito de 13 exercícios)
│   ├── schemas.ts                               # Schemas Zod para LocalAI, Benchmark, Preferences e Analyze v2
│   ├── local-ai.ts                              # classifyLocalModel(), sanitizeModelJsonText(), scoreBenchmarkResult(), sortBenchmarkResults()
│   └── index.ts                                 # Re-exports das novas funções e schemas
└── tests/
    └── local-ai.spec.ts                         # Testes unitários da classificação, sanitização e rubrica 0–100

apps/api/
├── .env.example                                 # Adiciona OLLAMA_BASE_URL e OLLAMA_TIMEOUT_MS
├── src/
│   ├── config/env.ts                            # Valida OLLAMA_BASE_URL e OLLAMA_TIMEOUT_MS
│   ├── database/
│   │   ├── migrations/
│   │   │   └── 0002_ai_provider_preferences.sql # Tabela singleton ai_provider_preferences
│   │   ├── database.service.ts                  # Executa 0001 e 0002 ordenadamente em runMigrations()
│   │   └── schema.ts                            # Mapeamento Drizzle de aiProviderPreferences
│   ├── local-ai/
│   │   ├── ollama.client.ts                     # HTTP fetch (/api/tags, /api/show, /api/chat + format + think:false + keep_alive:0)
│   │   ├── local-ocr.service.ts                 # OCR local via tesseract.js (por+eng)
│   │   ├── local-ai.service.ts                  # Descoberta, classificação, transcrição local (vision/hybrid-ocr/text) e preferências
│   │   ├── benchmark.service.ts                 # Orquestrador sequencial em memória com AbortController e ranking
│   │   ├── local-ai.controller.ts               # Rotas /local-ai/status, /models, /preferences, /benchmarks*
│   │   └── local-ai.module.ts
│   ├── transcriptions/
│   │   ├── transcriptions.service.ts            # Roteia provider 'cloud' (Gemini) vs 'local' (Ollama) + envelope de auditoria
│   │   └── transcriptions.module.ts             # Importa LocalAiModule
│   └── app.module.ts                            # Registra LocalAiModule
└── test/
    └── local-ai.integration.spec.ts             # Testes integração (descoberta, hybrid-ocr, benchmark, cancelamento, erros 503/504/422)

apps/web/
├── src/
│   ├── api/client.ts                            # Endpoints /local-ai/* e Analyze v2
│   ├── components/
│   │   └── LocalModelBenchmarkModal.tsx         # Comparador sequencial de modelos locais + "Usar como Padrão"
│   ├── steps/
│   │   ├── Step2Upload.tsx                      # Seletor Nuvem/Local, dropdown de modelos com badges, texto colado e botão Comparar
│   │   └── Step3Review.tsx                      # Exibe badge do provedor/modelo/modo usado na transcrição
│   └── App.tsx                                  # Integração de preferências, provedor local e abertura do rascunho vencedor na Revisão
└── tests/
    └── local-ai-ui.spec.tsx                     # Testes UI para seletor local, texto colado e modal de benchmark
```

**Structure Decision**: A extensão reutiliza integralmente os 3 pacotes existentes (`@volumetric/shared`, `@volumetric/api`, `@volumetric/web`), isolando a integração Ollama, OCR local (`tesseract.js`) e o motor de benchmark sequencial no módulo dedicado `apps/api/src/local-ai/` e mantendo retrocompatibilidade total com o fluxo em nuvem da feature `001`.

## Complexity Tracking

| Violation / Structural Choice | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| Extensão ao Princípio II da Constituição (`v1.0.0 → v1.1.0`) para suportar Ollama local + modo híbrido OCR→LLM | Permite executar o VoluMetric 100% offline com os modelos locais instalados no PC do usuário (atualmente todos textuais, sem `vision`), mantendo validação estrita via JSON Schema | Exigir exclusivamente `gemini-3-flash-preview` em nuvem impediria atender ao pedido do usuário de rodar e comparar suas IAs locais |
| Adição de `tesseract.js` no backend para modo híbrido | Os 5 modelos instalados no PC do usuário não possuem capacidade nativa de visão; OCR local em Node.js viabiliza extrair texto das imagens sem Python nem envio para nuvem | Obrigar o usuário a copiar e colar texto manualmente ou baixar outros modelos bloquearia o uso imediato das imagens existentes |
| Orquestrador sequencial em memória (`BenchmarkService`) com polling e `AbortController` | Avaliar 2–5 modelos locais em paralelo esgotaria RAM/VRAM do PC e falsearia tempos de resposta | Executar modelos em paralelo causaria swap/OOM; persistir execuções transitórias de benchmark no PostgreSQL adicionaria tabelas desnecessárias para comparações efêmeras |
