# Quickstart Validation Guide: Leitura Visual Resiliente e Multi-Ciclo (`003-multi-cycle-volume-vision`)

## Cenário 1 — Validação Automatizada do Monorepo
1. Executar na raiz:
   - `npm run build`
   - `npm run typecheck`
   - `npm test`
2. **Resultado esperado**: Todas as suítes (`packages/shared`, `apps/api` com `PGlite` em memória e `apps/web` com Vitest) aprovam sem regressões em fichas de ciclo único nem nos testes multi-ciclo.

## Cenário 2 — Transcrição Real com 2 Imagens no `qwen2.5vl:3b` (Visão Direta)
1. Garantir Ollama ativo em `http://127.0.0.1:11434` com `qwen2.5vl:3b` instalado.
2. Subir duas imagens (Imagem 1 = estrutura com exercícios; Imagem 2 = execução com 3 ciclos: Ciclo 1 `3x8`, Ciclo 2 `3x10`, Ciclo 3 `3x12`).
3. Acionar transcrição com `cycleRule: "all"`.
4. **Resultado esperado**: O sistema utiliza `num_ctx: 12288`, aplica `coerceRawVisionPayload` + dicionário de grupamentos, conclui sem erro de JSON e retorna os 3 ciclos detectados com somatório acumulado determinístico.

## Cenário 3 — Revisão Obrigatória Multi-Ciclo & Dashboard
1. Na Etapa 3, alternar inclusão/exclusão de um ciclo no painel **Ciclos da Ficha** e editar séries/cargas em uma aba de ciclo individual.
2. Verificar atualização instantânea dos KPIs acumulados antes de salvar.
3. Confirmar salvamento e abrir a Etapa 4 (Dashboard), alternando entre **Todos os Ciclos (Acumulado)** e cada ciclo individual.
