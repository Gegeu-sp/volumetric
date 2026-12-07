# Quickstart & Validation Guide: VoluMetric (`001-workout-volume-tracking`)

Este guia descreve os cenários executáveis para validar o **VoluMetric** tanto na **Fase A (MVP Estático)** quanto na **Fase B (Arquitetura Completa de Produção)**, em conformidade com [data-model.md](data-model.md), [openapi.yaml](contracts/openapi.yaml) e [vision-transcription.schema.json](contracts/vision-transcription.schema.json).

## 1. Pré-requisitos

- **Obrigatório**: `Node.js >= 20` (validado em `v24.22.0`) e `npm >= 10` (validado em `11.19.1`).
- **Para Fase B (Produção Local)**:
  - PostgreSQL 16 (via `infra/docker-compose.yml` com Docker ou instância PostgreSQL local).
  - Armazenamento de objetos S3-compatível (MinIO via `infra/docker-compose.yml`, Cloudflare R2, AWS S3 ou GCS) — ou `STORAGE_DRIVER=local` para validação sem bucket externo.
  - Opcional para transcrição real por imagem: `GEMINI_API_KEY` configurada no `.env` do backend (`apps/api/.env`). Sem chave, o fluxo offline via `POST /api/v1/transcriptions/demo` e o preenchimento manual permanecem 100% operacionais.

---

## 2. Caminho A — Validação do MVP Estático (`mvp/index.html`)

### Execução

Abra `mvp/index.html` diretamente no navegador ou sirva o diretório estático com um servidor HTTP local (ex.: `npx serve mvp`).

### Cenário Smoke Ponta a Ponta (SC-001 a SC-006)

1. **Etapa 1 (Aluno e Histórico)**:
   - Confirme o seed inicial `SUELI MENEZES PAIE (#14098)`.
   - Cadastre um novo aluno com código único e tente reutilizar `#14098` para confirmar bloqueio por duplicidade (`FR-002`).
   - Filtre a lista por nome e por código.
2. **Etapa 2 (Imagens e Transcrição)**:
   - Selecione o aluno, selecione a regra de ciclo (ex.: `Ciclo 5`), mantenha marcada a exclusão automática de aquecimentos/alongamentos e clique em **Testar com Exemplo das Imagens Enviadas** (ou envie imagens PNG/JPG/WebP reais / **Preencher Manualmente**).
   - Confirme transição automática para a Etapa 3 sem gravar ainda no histórico.
3. **Etapa 3 (Revisão Obrigatória)**:
   - Verifique os totais prévios em tempo real ao editar `Séries`, `Reps`, `Carga (kg)` ou alternar o checkbox `Vol.`.
   - Deixe `Aprender ajustes de segmento muscular no dicionário` marcado, altere o músculo de um exercício e clique em **Salvar e Ver Dashboard de Volume**.
4. **Etapa 4 (Dashboard de Volume)**:
   - Confirme os 4 cartões KPI, alterne o gráfico entre `Séries`, `Reps` e `Tonelagem`, valide que itens desmarcados exibem `Fora do volume` sem entrar nos totais, teste **Copiar Resumo** e **Imprimir / PDF** (`.no-print` oculto).
5. **Dicionário Muscular**:
   - Abra **Mapeamento Muscular**, adicione uma nova palavra-chave, altere um segmento e confirme que a regra persiste após recarregar a página (`localStorage`).

---

## 3. Caminho B — Validação da Arquitetura Completa de Produção

### 3.1 Infraestrutura e Variáveis de Ambiente

1. Suba PostgreSQL 16 + MinIO (quando Docker disponível):
   ```powershell
   docker compose -f infra/docker-compose.yml up -d
   ```
2. Configure `apps/api/.env` a partir de `apps/api/.env.example`:
   - `DATABASE_URL=postgresql://volumetric:volumetric@localhost:5432/volumetric`
   - `STORAGE_DRIVER=s3` (ou `local` sem Docker/MinIO) e credenciais S3/MinIO (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`).
   - `GEMINI_API_KEY=...` (opcional; se ausente, apenas `/transcriptions/analyze` retorna erro controlado `503`, mantendo `/transcriptions/demo` e revisão manual operacionais).
   - `WEB_ORIGIN=http://localhost:5173`

### 3.2 Instalação, Migrações e Testes Automatizados

```powershell
npm install
npm run db:migrate --workspace=apps/api
npm run db:seed --workspace=apps/api
npm test
```

Resultados esperados na suíte (`npm test`):
- **`packages/shared`**: testes determinísticos de `calculateWorkoutMetrics` (com carga presente, `loadKg = null`, `loadKg = 0`, todos excluídos de `includeInVolume`, soma exata e ordenação de segmentos) e `matchMuscleGroup` (prioridade do dicionário sobre sugestão da IA).
- **Contrato JSON Schema**: validação de fixtures contra `specs/001-workout-volume-tracking/contracts/vision-transcription.schema.json`.
- **`apps/api`**: testes de integração dos endpoints definidos em `contracts/openapi.yaml` (unicidade case-insensitive de `studentCode`, fluxo `presign -> analyze/demo -> review save`, persistência de `raw_ai_response` em `JSONB`, colunas geradas `total_reps` e `tonnage_kg`, cascade delete).
- **`apps/web`**: testes de renderização e guardas das 4 etapas e recálculo em tempo real na Revisão.

### 3.3 Execução Integrada (`apps/api` + `apps/web`)

```powershell
npm run dev
```

1. Verifique saúde da API: `GET http://localhost:3001/api/v1/health` → `{"status":"ok","database":"up","storage":"s3"}`.
2. Acesse `http://localhost:5173` e execute os cenários:
   - **Upload S3-compatível**: envie 2 imagens na Etapa 2; confirme chamada `POST /api/v1/uploads/presign`, upload `PUT` direto no bucket e retorno de URLs pré-assinadas na Etapa 3 (**Ver Imagens Enviadas**).
   - **Visão Computacional + Revisão Obrigatória**: execute `POST /api/v1/transcriptions/analyze` (ou `/demo`), verifique que `GET /api/v1/students/{id}/sessions` ainda **não** inclui o rascunho antes do clique em **Salvar**.
   - **Persistência Relacional e Auditoria**: após salvar na Etapa 3, confirme no PostgreSQL que `workout_sessions.raw_ai_response` contém o JSON bruto e que `workout_exercises.total_reps` e `workout_exercises.tonnage_kg` foram computados automaticamente pelo banco com valores idênticos aos do Dashboard (`SC-002`).
