# Research: Leitura Visual Resiliente e Contabilização de Volume Multi-Ciclo (`003-multi-cycle-volume-vision`)

## 1. Causas Raiz do Erro JSON no Ollama Local (`qwen2.5vl:3b`) com 2 Imagens

- **Decision**: Dimensionar `num_ctx` dinamicamente por quantidade de imagens (`12288` para 2 imagens, `8192` para 1 imagem, `4096` para texto puro) + `num_predict: 4096` + fallback automático para `format: 'json'` quando a resposta inicial com JSON Schema falhar no parse/validação.
- **Rationale**: Em modelos multimodais locais (`qwen25vl`), cada captura de tela de sistema de academia consome entre ~1.500 e ~3.000 tokens visuais. Com `num_ctx: 4096`, enviar Imagem 1 + Imagem 2 + prompt de sistema saturava a janela de contexto antes ou durante a geração da lista completa de exercícios + ciclos, truncando o JSON. Além disso, o fallback automático para `format: 'json'` contorna casos em que a gramática GBNF estrita falha ou engasga em modelos quantizados.
- **Alternatives considered**: Fixar `num_ctx: 32768` globalmente (rejeitado por consumir memória excessiva em modelos textuais/máquinas pessoais).

## 2. Normalização Pré-Validação (`coerceRawVisionPayload`)

- **Decision**: Introduzir `coerceRawVisionPayload(raw)` em `packages/shared/src/local-ai.ts` executada dentro de `validateSanitizedVisionPayload` antes do `VisionTranscriptionSchema.safeParse` (tanto no provedor local quanto no nuvem).
- **Rationale**: Modelos locais 3B–9B frequentemente devolvem `"load_kg": "25 kg"`, `"0"`, strings sem acento para enums (`"Quadriceps"`, `"Cardio"`, `"Aquecimento Geral"`), chaves extras ignoráveis ou `notes`/`equipment` omitidos. Sem coerção prévia, `VisionTranscriptionSchema.strict()` rejeitava toda a transcrição mesmo quando todos os dados da ficha estavam corretos. Com coerção determinística + `matchMuscleGroup`, garantimos validação segura sem relaxar os tipos finais do sistema.
- **Alternatives considered**: Remover `.strict()` sem normalizar (rejeitado porque strings de carga `"25 kg"` e tipos fora do enum ainda quebrariam o contrato).

## 3. Modelo de Dados & Quantificação Multi-Ciclo Retrocompatível

- **Decision**: Adicionar tabela filha `workout_exercise_cycles` vinculada a `workout_exercises` (`ON DELETE CASCADE`) + metadados `cycle_count` e `cycles_json` em `workout_sessions`, mantendo todos os campos multi-ciclo opcionais nas DTOs e no `calculateWorkoutMetrics(exercises, cycles?)`.
- **Rationale**: Preserva 100% dos registros legados (sessões antigas sem `workout_exercise_cycles` continuam usando exatamente `sets`, `reps_per_set` e `load_kg` com `total_reps` e `tonnage_kg` gerados no PostgreSQL) enquanto permite granularidade exata por ciclo (`Ciclo 1..N`) para fichas multi-ciclo, incluindo colunas geradas `total_reps` e `tonnage_kg` por ciclo e soma determinística acumulada.
- **Alternatives considered**: Apenas multiplicar `sets * N` no exercício único (rejeitado porque a Imagem 2 traz distribuição diferente de repetições e cargas por ciclo, ex.: Ciclo 1 `3x8`, Ciclo 2 `3x10`, Ciclo 3 `4x12`).

## 4. Migração do Timeout Legado em `ai_provider_preferences`

- **Decision**: Na migração `0003_multi_cycle_volume.sql`, atualizar `timeout_ms = 300000` para o registro singleton `id = 1` quando ainda estiver com o legado `120000` (e atualizar o default da coluna).
- **Rationale**: Bancos já inicializados pela migração `0002` guardavam `120000`, sobrescrevendo o novo padrão `OLLAMA_TIMEOUT_MS=300000`.

## 5. UX Multi-Ciclo nas Etapas 2, 3 e 4

- **Decision**: Adicionar `all` como regra padrão em `CYCLE_RULES` ("Contabilizar todos os ciclos detectados na Imagem 2"), painel de **Ciclos da Ficha** com inclusão/exclusão por ciclo e abas (`Todos os Ciclos` + `Ciclo 1..N`) na Etapa 3 (`Step3Review`), e seletor de escopo + resumo por ciclo no Dashboard (`Step4Dashboard`).
- **Rationale**: Atende diretamente ao fluxo do treinador sem quebrar nenhuma interação de fichas de 1 ciclo.
