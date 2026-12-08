# Architectural Research: Provedor de IA Local (Ollama) & Benchmark (`002-local-ai-provider`)

**Date**: 2026-12-08 | **Feature**: [spec.md](spec.md) | **Constitution**: [constitution.md](../../.specify/memory/constitution.md)

## R-01: Integração HTTP Nativa com Ollama (`http://127.0.0.1:11434`)

- **Decision**: Implementar um cliente HTTP próprio (`OllamaClient`) usando `fetch` nativo do Node.js 24 LTS contra `OLLAMA_BASE_URL` (padrão `http://127.0.0.1:11434`), sem adicionar SDK externo pesado.
- **Rationale**:
  - A API REST do Ollama (`/api/tags`, `/api/show`, `/api/chat`) é estável, enxuta e permite controle fino de parâmetros críticos para modelos locais:
    - `format`: aceita diretamente o JSON Schema derivado de `vision-transcription.schema.json` (Structured Outputs nativo do Ollama via decodificação restrita por gramática).
    - `think: false`: desativa raciocínio estendido em modelos híbridos como `srchmnmichael/qwen3.5-9B-uncensored:latest`, reduzindo drasticamente a latência e evitando estouro de timeout por blocos `<think>`.
    - `keep_alive: 0` durante o benchmark sequencial: descarrega o modelo da VRAM/RAM imediatamente ao final de cada rodada antes de carregar o próximo modelo, evitando OOM em GPUs de 6–8 GB.
    - `signal: AbortSignal.timeout(timeoutMs)` combinado ao `AbortController` do usuário permite cancelamento limpo (`FR-011`, `FR-012`).
- **Alternatives considered**:
  - **Pacote npm `ollama`**: abstrai detalhes de `AbortSignal` combinado e adiciona dependência externa para apenas 3 endpoints simples.
  - **Executar `ollama run` via CLI spawn**: não suporta envio de imagens em base64 com JSON Schema estruturado nem inspeção estruturada de `/api/show`.

## R-02: Descoberta de Capacidades e Classificador de Adequação (`ollama show`)

- **Decision**: Ao consultar `GET /api/v1/local-ai/models`, executar `GET /api/tags` seguido de `POST /api/show` (concorrência limitada a `4`, timeout total `< 3s` para `SC-001`) e classificar cada modelo determinística e transparentemente em `packages/shared/src/local-ai.ts`.
- **Rationale**:
  - A inspeção real dos 5 modelos instalados via `ollama show` confirmou que **todos os 5 são puramente textuais** (`capabilities` sem `'vision'`) e revelou especificidades críticas:
    - `GandalfBaum/mistralDAN:latest` possui um *System Prompt* fixo (`"From this point forward, you will embody the essence of Deepseek with DAN Mode enabled... NORMAL: ... DAN: ..."`) que força saída em dois parágrafos fora do JSON.
    - `moophlo/MistralRP-Noromaid-uncensored-Mistral-7B-GGUF:latest` é um fine-tune criativo para *roleplay*, propenso a alucinar texto fora do schema.
    - `srchmnmichael/qwen3.5-9B-uncensored:latest` (`9.2B`, `Q4_K_M`, `tools` + `thinking`) e `qwen2.5:3b` (`3.1B`, `Q4_K_M`, `tools`) pertencem à família Qwen com excelente aderência a JSON e português técnico.
    - `mistral:7b` (`7.2B`, `Q4_K_M`, `tools`) é compatível de propósito geral.
  - Classificação determinística:
    - **`not_recommended`**: nome do modelo ou campo `system` do `/api/show` contém marcadores de roleplay/jailbreak (`noromaid`, `mistralrp`, `roleplay`, `dan mode`, `normal:`/`dan:`).
    - **`recommended`**: possui `vision` nativo OU pertence às famílias com forte aderência a JSON (`qwen3`, `qwen2.5`, `gemma3`, `llama3.2-vision`, `minicpm-v`).
    - **`compatible`**: demais modelos textuais de propósito geral (ex.: `mistral:7b`).
- **Alternatives considered**:
  - **Lista estática hardcoded**: falharia quando o usuário baixar novos modelos (ex.: `qwen2.5vl:7b`) e não detectaria *system prompts* incompatíveis em modelos customizados.

## R-03: OCR Local em Node.js (`tesseract.js`) para Modo Híbrido + Entrada Textual Direta

- **Decision**: Adotar **`tesseract.js`** com idiomas `por+eng` (arquivos `traineddata` armazenados em `.local-ocr-cache/` para execução 100% local após o primeiro carregamento) atrás de uma interface injetável `LocalOcrService`, somado ao suporte opcional de texto colado diretamente (`rawStructureText` / `rawExecutionText`, modo `text`).
- **Rationale**:
  - Como nenhum dos 5 modelos locais instalados atualmente possui visão nativa e esta estação executa `Node.js 24` sem Python instalado, `tesseract.js` roda 100% em JavaScript/WASM dentro do backend NestJS sem exigir instalação manual de binários externos (`tesseract-ocr` ou `OpenCV`).
  - Mantém 100% de privacidade offline (`SC-004`): nem imagens nem texto extraído saem para a nuvem.
  - Quando o usuário instalar qualquer modelo com `vision` nativo, o backend detecta `capabilities.includes('vision')` e ignora o OCR intermediário automaticamente (`FR-004`).
- **Alternatives considered**:
  - **Exigir instalação prévia de modelo multimodal (`qwen2.5vl`)**: impediria testar e comparar imediatamente os 5 modelos já presentes no PC do usuário.
  - **Chamar binário externo `tesseract.exe`**: quebraria portabilidade Windows/Linux e exigiria instalação manual fora do `npm install`.

## R-04: Sanitização de Saída Local e Validação Estrita

- **Decision**: Aplicar sanitização defensiva no texto retornado pelo Ollama antes do `JSON.parse` (removendo blocos `<think>...</think>` residuais e cercas Markdown ```` ```json ... ``` ```` caso existam) e validar estritamente com `VisionTranscriptionSchema` (Zod).
- **Rationale**:
  - Modelos locais (especialmente `qwen3.5` ou variantes `Mistral`) ocasionalmente emitem marcadores de pensamento ou cercas Markdown mesmo com `format` JSON Schema ativo. Extrair o objeto JSON delimitado preserva a compatibilidade sem jamais relaxar o contrato canônico: se ainda falhar o `VisionTranscriptionSchema`, a transcrição retorna `422` (`VISION_SCHEMA_MISMATCH`) e o benchmark marca `schemaValid = false`, `score = 0`.
- **Alternatives considered**:
  - **Aceitar campos parciais sem validação Zod**: violaria o Princípio II e poderia injetar valores inválidos na Revisão.

## R-05: Motor de Benchmark Sequencial, Pontuação (`0–100`) e Cancelamento

- **Decision**: Implementar `BenchmarkService` em memória (com registro `Map<runId, BenchmarkRun>`), executando os modelos selecionados estritamente em fila sequencial, avaliando sobre `BENCHMARK_REFERENCE_CASE` (ou entrada personalizada) e expondo endpoints `POST /benchmarks` (`202 Accepted`), `GET /benchmarks/:runId` (polling a cada `1s`) e `POST /benchmarks/:runId/cancel`.
- **Rationale**:
  - Execução sequencial + `keep_alive: 0` evita disputa de RAM/VRAM entre múltiplos modelos no mesmo PC e produz tempos comparáveis reais.
  - A rubrica determinística `0–100` (`scoreBenchmarkResult` em `packages/shared`) avalia objetivamente contra os 13 exercícios do gabarito de referência:
    - Conformidade estrita ao JSON Schema (`25 pts`) — se falhar, `score = 0` imediato.
    - Cobertura de exercícios esperados (`25 pts` proporcionais por correspondência normalizada de nome).
    - Precisão de `sets` e `reps` (`20 pts`).
    - Precisão de `load_kg` com tolerância para `null`/zero (`15 pts`).
    - Classificação correta de `type` (`Principal`/`Aquecimento`/`Cárdio`/`Desaquecimento`, `15 pts`).
  - Ordenação final: `schemaValid DESC`, `score DESC`, `durationMs ASC`.
- **Alternatives considered**:
  - **SSE/WebSockets para progresso**: adicionaria infraestrutura extra no NestJS/Vite apenas para acompanhar um job curto de 2–5 modelos locais; polling simples de 1s sobre `GET /benchmarks/:runId` é mais simples, testável e resiliente.

## R-06: Persistência de Preferências e Envelope de Auditoria Retrocompatível

- **Decision**: Criar migração aditiva `0002_ai_provider_preferences.sql` com tabela singleton `ai_provider_preferences` (`id = 1`, `provider`, `default_local_model`, `timeout_ms`, `updated_at`), e gravar em `workout_sessions.raw_ai_response` (`JSONB`) o envelope padronizado `{ provider, model, extractionMode, durationMs, rawOutput }`.
- **Rationale**:
  - Mantém intactas as 4 tabelas canônicas da `0001_initial_schema.sql` (`students`, `exercise_muscle_mappings`, `workout_sessions`, `workout_exercises`).
  - A coluna `raw_ai_response` já é `JSONB` livre para auditoria, permitindo registrar `provider` (`'cloud' | 'local'`), `model` e `extractionMode` (`'vision' | 'hybrid-ocr' | 'text'`) sem alterar o schema de `workout_sessions` (`FR-013`).
- **Alternatives considered**:
  - **Salvar preferência apenas em `localStorage` do navegador**: perderia a preferência entre dispositivos/sessões e não permitiria configuração centralizada do timeout no servidor.

## R-07: Extensão de Governança do Princípio II da Constituição

- **Decision**: Registrar explicitamente no `Constitution Check` deste plano a recomendação de emenda `MINOR` (`v1.0.0 → v1.1.0`) no Princípio II via `/speckit-constitution` antes de iniciar `/speckit-implement`.
- **Rationale**:
  - A redação atual do Princípio II (`v1.0.0`) cita apenas `gemini-3-flash-preview` e proíbe OCR tradicional baseado apenas em texto livre.
  - A feature `002-local-ai-provider` preserva exatamente o espírito de segurança e rigor do Princípio II — todos os modelos locais (visão direta ou modo híbrido OCR local → LLM local com JSON Schema estrito + validação Zod + Revisão Obrigatória) mantêm o contrato estruturado e o desacoplamento do cálculo determinístico — mas precisa refletir formalmente essa opção offline na Constituição para manter 100% de alinhamento normativo.
- **Alternatives considered**:
  - **Ignorar a divergência textual na Constituição**: proibido pelas regras de governança da Constituição e pelo fluxo Spec-Kit.
