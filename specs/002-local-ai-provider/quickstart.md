# Quickstart & Validation Guide: Provedor de IA Local & Benchmark (`002-local-ai-provider`)

Este guia descreve os cenários executáveis para validar a integração de **IA Local (Ollama)**, extração híbrida (`tesseract.js`) e **Benchmark Comparativo de Modelos** no VoluMetric, em conformidade com [data-model.md](data-model.md) e [local-ai-openapi.yaml](contracts/local-ai-openapi.yaml).

## 1. Pré-requisitos

- **Ollama em execução local**: serviço ativo em `http://127.0.0.1:11434` (`ollama list` listando seus modelos instalados).
- **Configuração da API (`apps/api/.env`)**:
  - `OLLAMA_BASE_URL=http://127.0.0.1:11434` (padrão)
  - `OLLAMA_TIMEOUT_MS=120000` (padrão de 2 minutos para modelos 9B em CPU/GPU)
- **Nota sobre execução em produção vs. local**: Para testar Ollama local sem bloquear no firewall de sandbox, execute `npm run dev` fora do sandbox ou via terminal local do Windows apontando para `127.0.0.1:11434`.

---

## 2. Cenários de Validação Ponta a Ponta

### Cenário 1 — Descoberta Dinâmica e Classificação de Adequação (`SC-001`)

1. Suba a API e acesse `GET /api/v1/local-ai/models` (ou selecione **"IA Local"** na Etapa 2 da interface web).
2. **Resultado esperado**:
   - Resposta em menos de 3 segundos listando os 5 modelos instalados no seu PC.
   - `srchmnmichael/qwen3.5-9B-uncensored:latest` e `qwen2.5:3b` aparecem com selo **Recomendado** (`Texto + Leitura Prévia`).
   - `mistral:7b` aparece como **Compatível** (`Texto + Leitura Prévia`).
   - `moophlo/MistralRP-Noromaid-uncensored-Mistral-7B-GGUF:latest` e `GandalfBaum/mistralDAN:latest` exibem selo de alerta **Não Recomendado** com justificativa clara.

### Cenário 2 — Benchmark Comparativo Sequencial nos Seus Modelos (`SC-002`)

1. Na Etapa 2 (com "IA Local" selecionada), abra **Comparar Modelos Locais**.
2. Marque os modelos instalados que deseja comparar (ex.: `qwen3.5-9B-uncensored`, `qwen2.5:3b`, `mistral:7b`, `mistralDAN`) e clique em **Iniciar Benchmark** com a **Ficha de Referência**.
3. **Resultado esperado**:
   - Os modelos executam sequencialmente (um por vez, liberando memória entre rodadas via `keep_alive: 0`) com atualização contínua via `GET /api/v1/local-ai/benchmarks/:runId`.
   - Ao final, o ranking ordena os modelos por conformidade ao JSON Schema, pontuação (`0`–`100`) e latência em segundos.
   - Clicar em **Usar como Padrão** persiste a escolha via `PATCH /api/v1/local-ai/preferences`.
   - Testar **Cancelar Benchmark** durante uma execução preserva os resultados já finalizados.

### Cenário 3 — Transcrição Local Híbrida / Texto + Revisão Obrigatória + Auditoria (`SC-003`, `SC-004`)

1. Com o modelo vencedor selecionado como padrão na Etapa 2:
   - Envie 2 imagens reais do treino (modo `hybrid-ocr` executando OCR local) **ou** cole o texto da ficha no campo opcional de entrada textual (modo `text`).
2. Clique em **Transcrever com IA Local**.
3. **Resultado esperado**:
   - Nenhuma chamada externa é feita para a nuvem (`SC-004`).
   - O sistema aplica o dicionário `exercise_muscle_mappings` e direciona o rascunho para a **Etapa 3 (Revisão Obrigatória)** sem gravar nada em `workout_sessions` antes do clique em **Salvar**.
   - Após salvar na Etapa 3, inspecione `workout_sessions.raw_ai_response` no banco e confirme o registro de `{ provider: "local", model: "<nome-do-modelo>", extractionMode: "hybrid-ocr" | "text", durationMs, rawOutput }`.

### Cenário 4 — Resiliência com Serviço Offline ou Resposta Inválida (`SC-005`)

1. Pare temporariamente o serviço Ollama (ou selecione `GandalfBaum/mistralDAN:latest` na transcrição).
2. **Resultado esperado**:
   - `GET /api/v1/local-ai/status` retorna `available: false` de forma limpa, sem erro `500`.
   - A interface exibe alerta claro com botões de reconectar, voltar para **IA em Nuvem**, **Testar com Exemplo** ou **Preencher Manualmente**, preservando aluno e imagens selecionados.

---

## 3. Verificação Automatizada

```powershell
npm run build
npm run typecheck
npm test
```

A suíte automatizada cobre:
- **`packages/shared`**: classificador de adequação (`classifyLocalModel`), sanitizador de JSON local, rubrica `scoreBenchmarkResult` (`0–100`) e ordenação de ranking.
- **`apps/api`**: descoberta mockada (`/api/tags` + `/api/show`), `analyze` local (`vision`, `hybrid-ocr` com mock de OCR e `text`), auditoria `raw_ai_response`, preferências `PATCH /local-ai/preferences`, execução sequencial e cancelamento de `BenchmarkService`, e erros `503`/`504`/`422`.
- **`apps/web`**: seletor de provedor `Nuvem` vs `Local` na Etapa 2, campo de texto colado, modal de Benchmark com polling/cancelamento/seleção do vencedor e preservação da Revisão Obrigatória.
