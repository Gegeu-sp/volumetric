# Data Model: Provedor de IA Local & Benchmark (`002-local-ai-provider`)

**Date**: 2026-12-08 | **Spec**: [spec.md](spec.md) | **Base Model**: [001 data-model.md](../001-workout-volume-tracking/data-model.md)

## 1. Adição ao Schema PostgreSQL (`0002_ai_provider_preferences.sql`)

Mantém intactas as 4 tabelas canônicas da migração `0001_initial_schema.sql` (`students`, `exercise_muscle_mappings`, `workout_sessions`, `workout_exercises`) e adiciona apenas a tabela singleton de preferência do provedor de IA (`FR-013`):

```sql
-- Preferência ativa de provedor e modelo local (singleton id = 1)
CREATE TABLE IF NOT EXISTS ai_provider_preferences (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    provider VARCHAR(20) NOT NULL DEFAULT 'cloud' CHECK (provider IN ('cloud', 'local')),
    default_local_model VARCHAR(180),
    timeout_ms INTEGER NOT NULL DEFAULT 120000 CHECK (timeout_ms BETWEEN 5000 AND 600000),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO ai_provider_preferences (id, provider, default_local_model, timeout_ms)
VALUES (1, 'cloud', NULL, 120000)
ON CONFLICT (id) DO NOTHING;
```

## 2. Envelope de Auditoria em `workout_sessions.raw_ai_response` (`JSONB`)

Para cumprir `FR-013` sem quebrar auditorias anteriores da `001`:

```json
{
  "provider": "local",
  "model": "srchmnmichael/qwen3.5-9B-uncensored:latest",
  "extractionMode": "hybrid-ocr",
  "durationMs": 4820,
  "rawOutput": {
    "metadata": { "...": "..." },
    "exercises": [ "..." ]
  }
}
```

- `provider`: `'cloud' | 'local'`
- `model`: identificador exato do modelo (ex.: `'gemini-3-flash-preview'` ou `'qwen2.5:3b'`)
- `extractionMode`: `'vision' | 'hybrid-ocr' | 'text'`
- `durationMs`: latência medida em milissegundos
- `rawOutput`: objeto JSON bruto retornado pelo provedor antes do mapeamento muscular do sistema

## 3. Entidades de Domínio (`packages/shared`)

### 3.1 `LocalModelDescriptor`
- `name`: `string` (ex.: `srchmnmichael/qwen3.5-9B-uncensored:latest`)
- `sizeBytes`: `number`
- `parameterSize`: `string | null` (ex.: `'9.2B'`, `'3.1B'`)
- `quantization`: `string | null` (ex.: `'Q4_K_M'`)
- `family`: `string | null` (ex.: `'qwen35'`, `'qwen2'`, `'llama'`)
- `capabilities`: `string[]` (retornado por `ollama show`, ex.: `['completion', 'tools', 'thinking']`)
- `hasVision`: `boolean` (`capabilities.includes('vision')`)
- `extractionMode`: `'vision' | 'hybrid-ocr'`
- `suitability`: `'recommended' | 'compatible' | 'not_recommended'`
- `suitabilityReason`: `string` (explicação em `pt-BR`)

### 3.2 `AiProviderPreference`
- `provider`: `'cloud' | 'local'`
- `defaultLocalModel`: `string | null`
- `timeoutMs`: `number` (`5000..600000`, padrão `120000`)
- `updatedAt`: `string` (ISO timestamp)

### 3.3 `BenchmarkRun` & `ModelBenchmarkResult`
- `BenchmarkRun`:
  - `runId`: `UUID`
  - `status`: `'running' | 'completed' | 'cancelled'`
  - `inputMode`: `'reference' | 'images' | 'text'`
  - `cycleRule`: `CycleRule`
  - `totalModels`: `number`
  - `completedModels`: `number`
  - `currentModel`: `string | null`
  - `startedAt`: `string`
  - `finishedAt`: `string | null`
  - `results`: `ModelBenchmarkResult[]` (ordenado automaticamente: `schemaValid DESC`, `score DESC`, `durationMs ASC`)
- `ModelBenchmarkResult`:
  - `model`: `string`
  - `extractionMode`: `'vision' | 'hybrid-ocr' | 'text'`
  - `status`: `'pending' | 'running' | 'passed' | 'failed' | 'cancelled'`
  - `durationMs`: `number | null`
  - `schemaValid`: `boolean`
  - `extractedCount`: `number`
  - `score`: `number` (`0` a `100`; `0` quando `schemaValid === false` ou sem gabarito no modo personalizado -> `null` quando `inputMode !== 'reference'`)
  - `breakdown`: `{ schema: number; coverage: number; setsReps: number; load: number; exerciseType: number } | null`
  - `error`: `string | null`
  - `draft`: `TranscriptionDraftDto | null` (permite inspecionar ou enviar diretamente para a Etapa 3 de Revisão)

## 4. Rubrica Determinística de Pontuação (`0–100`)

Aplicada no modo `inputMode === 'reference'` comparando contra os **13 exercícios do gabarito `DEMO_EXERCISES_BASE`** (mesmos dados reais das capturas de referência):

| Critério | Peso Máximo | Regra Determinística |
| :--- | :--- | :--- |
| **Conformidade JSON Schema** | `25` | `25` se passar estritamente em `VisionTranscriptionSchema`; se falhar, `score = 0` imediato |
| **Cobertura de Exercícios** | `25` | Proporcional aos exercícios do gabarito encontrados (comparação normalizada por nome/palavra-chave principal) |
| **Precisão de Séries e Reps** | `20` | Proporcional aos exercícios pareados com `sets` e `reps` exatos conforme a regra de ciclo |
| **Precisão de Carga (`load_kg`)** | `15` | Proporcional aos exercícios pareados com `load_kg` correto (inclusive `null` para exercícios sem carga) |
| **Classificação de Tipo (`type`)** | `15` | Proporcional aos exercícios pareados com `type` exato (`Principal`, `Aquecimento`, `Cárdio`, `Desaquecimento`) |

## 5. Ciclo de Vida do Benchmark Sequencial

```mermaid
stateDiagram-v2
    [*] --> Running: POST /local-ai/benchmarks (modelos selecionados)
    Running --> EvaluatingModel: Seleciona próximo modelo da fila
    EvaluatingModel --> ModelDone: Resposta validada + keep_alive=0 (libera VRAM)
    ModelDone --> Running: Ainda há modelos na fila
    ModelDone --> Completed: Todos modelos avaliados + Ranking ordenado
    Running --> Cancelled: POST /local-ai/benchmarks/:runId/cancel (preserva parciais)
    EvaluatingModel --> Cancelled: AbortController cancela chamada atual
    Completed --> [*]
    Cancelled --> [*]
```
