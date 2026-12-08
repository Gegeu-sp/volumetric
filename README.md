<div align="center">

# VoluMetric — Gestão de Volume de Treino por Imagem

**Plataforma inteligente em 4 etapas para transcrição de fichas de treino por imagem, revisão humana obrigatória e quantificação determinística de volume muscular.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.4-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Gemini 3 Flash](https://img.shields.io/badge/Gemini_3_Flash-Vision_OCR-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![S3 Storage](https://img.shields.io/badge/Storage-S3_Compatible-569A31?style=for-the-badge&logo=amazons3&logoColor=white)](https://aws.amazon.com/s3/)
[![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

</div>

---

## Visão Geral & Jornada em 4 Etapas

O **VoluMetric** foi projetado para interpretar capturas de tela de sistemas de academia com tabelas densas, colunas mescladas e múltiplos ciclos, cruzando a lista de exercícios (**Imagem 1**) com a prescrição de ciclos, séries, repetições e cargas (**Imagem 2**):

1. **Aluno e Histórico**: cadastro com código identificador único (case-insensitive), busca instantânea por nome/código e histórico cronológico de sessões.
2. **Upload das 2 Imagens e Visão IA**: envio via drag-and-drop (PNG, JPG ou WebP até 10 MB), seleção da regra de ciclo (**Todos os Ciclos / Multi-Ciclo**, `Cabeçalho` ou `Ciclo 1` a `Ciclo 6`), exclusão automática opcional de aquecimentos/alongamentos, modo demonstração offline e preenchimento manual.
3. **Revisão Humana Obrigatória (Multi-Ciclo)**: conferência visual das imagens originais lado a lado com a tabela editável, seleção de ciclos incluídos no cálculo, edição de séries/repetições/cargas por ciclo ou acumulado, recálculo em tempo real e aprendizado opcional no dicionário muscular antes da gravação.
4. **Dashboard Multi-Ciclo e Exportação**: 4 cartões KPI, seletor de escopo (**Todos os Ciclos Acumulado** ou **Ciclo individual**), resumo ciclo a ciclo, gráfico comparativo alternável (`Séries`, `Reps`, `Tonelagem`), tabela por segmento com percentuais, detalhamento por exercício, cópia de resumo textual e impressão/PDF limpa (`@media print`).

---

## Arquitetura do Projeto

### Fase A — MVP Estático (`mvp/index.html`)
- SPA autocontida em HTML5, JavaScript puro, Tailwind CSS CDN, Chart.js e ícones Lucide.
- Persistência imediata no navegador via `localStorage` (`volumetric_students_v1`, `volumetric_workouts_v1`, `volumetric_mappings_v1`).
- Inclui aluno de referência (`SUELI MENEZES PAIE — #14098`), 28 regras iniciais de mapeamento muscular, modo **Testar com Exemplo das Imagens Enviadas**, preenchimento manual e suporte opcional à chave Gemini apenas em sessão (`sessionStorage`, sem credenciais fixadas no código).

### Fase B — Arquitetura Completa de Produção
- **`packages/shared` (`@volumetric/shared`)**: taxonomia canônica de 12 segmentos musculares, 4 tipos de exercício (`Principal`, `Aquecimento`, `Cárdio`, `Desaquecimento`), schemas Zod, motor determinístico `calculateWorkoutMetrics`, `matchMuscleGroup` e testes de contrato JSON Schema com Ajv.
- **`apps/api` (`@volumetric/api`)**: API REST **NestJS 11 + TypeScript** com **PostgreSQL 16 + Drizzle ORM** (e driver embarcado `pglite://` opcional para dev/testes), armazenamento privado **S3-compatível** via URLs pré-assinadas (`@aws-sdk/client-s3` + driver `local` opcional) e integração server-side ao **`gemini-3-flash-preview`** (`@google/genai`) com JSON Schema estrito e backoff exponencial.
- **`apps/web` (`@volumetric/web`)**: SPA **React 19 + Vite 6 + TypeScript + Tailwind CSS 4 + Chart.js** conectada à API REST e compartilhando as mesmas regras determinísticas de `@volumetric/shared`.
- **`infra/docker-compose.yml`**: provisionamento local de **PostgreSQL 16** + **MinIO** (S3 compatível) com criação automática de bucket privado.

---

## Estrutura do Repositório

```text
volumetric/
├── mvp/
│   └── index.html                     # Fase A: MVP estático zero-atrito
├── packages/
│   └── shared/                        # Domínio determinístico, Zod schemas, mapeamento e contratos
├── apps/
│   ├── api/                           # API REST NestJS 11 + Drizzle + PostgreSQL + S3 + Gemini 3 Flash
│   └── web/                           # SPA React 19 + Vite + TypeScript + Tailwind + Chart.js
├── infra/
│   └── docker-compose.yml             # PostgreSQL 16 + MinIO (S3 local)
├── specs/                             # Documentação Spec-Kit (spec, plan, data-model, contracts, tasks)
└── package.json                       # Workspaces npm
```

---

## Modelo Relacional & Endpoints REST

### Tabelas PostgreSQL (`apps/api/src/database/migrations/0001_initial_schema.sql`)
- `students`: cadastro de alunos com unicidade case-insensitive em `student_code`.
- `exercise_muscle_mappings`: dicionário personalizável palavra-chave → segmento muscular canônico.
- `workout_sessions`: sessões vinculadas (`ON DELETE CASCADE`), URLs/chaves das imagens, auditoria `raw_ai_response` (`JSONB`) e totais consolidados.
- `workout_exercises`: itens validados na revisão com colunas geradas `total_reps` e `tonnage_kg` (`GENERATED ALWAYS AS ... STORED`) e índices dedicados (`idx_sessions_student_date`, `idx_exercises_session`, `idx_exercises_muscle`).

### Principais Endpoints (`/api/v1`)
- `GET /health` — status da API, PostgreSQL e driver de storage (`s3` | `local`)
- `GET|POST /students` e `GET|PATCH|DELETE /students/:studentId` — gestão de alunos
- `GET|POST /mappings` e `PATCH|DELETE /mappings/:mappingId` — dicionário muscular
- `POST /uploads/presign` — emissão de URL pré-assinada `PUT` (PNG/JPG/WebP até 10 MB)
- `POST /transcriptions/analyze` e `POST /transcriptions/demo` — transcrição multimodal (`cloud` Gemini ou `local` Ollama) ou fixture offline (rascunho efêmero)
- `GET /local-ai/status` e `GET /local-ai/models` — detecção do serviço Ollama local, capacidades (`vision` vs somente texto) e selo de adequação
- `GET|PATCH /local-ai/preferences` — preferência persistida de provedor (`cloud` | `local`), modelo local padrão e timeout
- `POST|GET /local-ai/benchmarks` e `POST /local-ai/benchmarks/:runId/cancel` — benchmark comparativo sequencial entre modelos locais
- `GET|POST /students/:studentId/sessions` e `GET|DELETE /sessions/:sessionId` — persistência revisada, dashboard e histórico

---

## IA Local (Ollama) & Benchmark Comparativo

O VoluMetric suporta alternar entre **Nuvem (`gemini-3-flash-preview`)** e **IA Local (`Ollama`)** diretamente na **Etapa 2**, mantendo a **Revisão Humana Obrigatória (Etapa 3)** e os cálculos determinísticos em `@volumetric/shared`.

### Modos de Extração Suportados
- **Modo Visão Direta (`vision`)**: ativado automaticamente quando o modelo Ollama possui capacidade `vision` (ex.: `qwen2.5vl:3b`). Envia as imagens diretamente para leitura visual das tabelas e prescrições.
- **Modo Híbrido (`hybrid-ocr`)**: ativado automaticamente para modelos somente texto via OCR local com **`tesseract.js` (`por+eng`)**.
- **Modo Texto Colado (`text`)**: campos opcionais na Etapa 2 para colar o texto da estrutura e execução diretamente sem depender de OCR.

### Variáveis de Ambiente (`apps/api/.env`)
- `OLLAMA_BASE_URL`: URL do servidor Ollama local (padrão `http://127.0.0.1:11434`).
- `OLLAMA_TIMEOUT_MS`: tempo limite por requisição/modelo em ms (padrão `300000`, faixa `5000..600000`).

### Recomendação & Resultados Empíricos Locais
Para transcrição direta do texto contido nas capturas de tela **100% offline**, recomenda-se instalar um modelo multimodal leve:

```powershell
ollama pull qwen2.5vl:3b
```

| Modelo | Capacidade | Modo no VoluMetric | Resultado Observado no Hardware Local |
| :--- | :--- | :--- | :--- |
| **`qwen2.5vl:3b`** (`3.8B`, `Q4_K_M`) | `completion`, `vision` | **Recomendado (`vision`)** | **89,1s**, JSON Schema estrito válido, transcrição fiel de aluno, códigos, exercícios, séries, repetições e cargas direto da imagem |
| **`qwen2.5:3b`** (`3.1B`, `Q4_K_M`) | `completion`, `tools` | Recomendado (`hybrid-ocr` / `text`) | Mais rápido entre os textuais (`21,2s` para 3 exercícios com schema estrito, ~14,4 tok/s); útil com texto colado, mas excedeu `120s` na ficha completa de 13 exercícios |
| **`srchmnmichael/qwen3.5-9B-uncensored:latest`** (`9.2B`) | `completion`, `tools`, `thinking` | Recomendado (`hybrid-ocr` / `text`) | Excedeu `120s` por peso do modelo no hardware local |
| **`mistral:7b`** (`7.2B`) | `completion`, `tools` | Compatível (`hybrid-ocr` / `text`) | Excedeu `120s` no hardware local |
| **`moophlo/MistralRP-Noromaid-uncensored-Mistral-7B-GGUF:latest`** | `completion` | Não Recomendado | Modelo de *roleplay*; erro de *sampler* no Ollama (`HTTP 400`) com JSON Schema (fallback automático para `format: "json"` adicionado) |
| **`GandalfBaum/mistralDAN:latest`** | `completion` | Não Recomendado | System prompt fixo de *DAN Mode* incompatível com saída JSON estrita; excedeu `300s` |

> Na listagem automática (`GET /api/v1/local-ai/models`), o VoluMetric prioriza modelos com capacidade `vision` e adequação `Recomendado`.

---

## Como Executar

### Opção 1 — MVP Estático (Sem Backend)
Abra [mvp/index.html](mvp/index.html) diretamente no navegador (ou execute `npx serve mvp`).

### Opção 2 — Aplicação Completa de Produção

#### 1. Pré-requisitos
- **Node.js >= 20** e **npm >= 10**
- **Docker** (opcional para PostgreSQL 16 + MinIO via `infra/docker-compose.yml`), ou modo embarcado sem Docker (`DATABASE_URL=pglite://.local-db` + `STORAGE_DRIVER=local`).

#### 2. Instalação e Configuração
```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
```

Suba os serviços locais (opcional com Docker):
```powershell
docker compose -f infra/docker-compose.yml up -d
```

Configure no arquivo `apps/api/.env`:
- `DATABASE_URL`: `postgresql://volumetric:volumetric@localhost:5432/volumetric` (ou `pglite://.local-db` sem Docker)
- `STORAGE_DRIVER`: `s3` (produção/MinIO) ou `local` (desenvolvimento local)
- `GEMINI_API_KEY`: chave server-side do Google Gemini (opcional; sem ela, `/api/v1/transcriptions/demo` e o preenchimento manual permanecem operacionais)
- `OLLAMA_BASE_URL` / `OLLAMA_TIMEOUT_MS`: endpoint e timeout do Ollama local (`http://127.0.0.1:11434` e `300000` ms por padrão; janela dinâmica de contexto `12288` para 2 imagens com fallback automático `format: 'json'` e normalização pré-validação `coerceRawVisionPayload`)

#### 3. Migrações, Seed, Testes e Execução
```powershell
npm run build
npm run db:migrate
npm run db:seed
npm test
npm run dev
```

- **Frontend Web**: `http://localhost:5173`
- **API REST**: `http://localhost:3001/api/v1` (`GET /api/v1/health`)

---

## Autor & Suporte Técnico

Projeto desenvolvido por **Argeu Rodrigues**  
🎓 4º semestre de ADS na Faculdade Anhembi Morumbi  
🏋️‍♂️ Personal Trainer | CREF: 158814-G/SP

**Contato (suporte técnico):** Projeto de uso pessoal. Para manutenção/suporte, consulte o responsável pelo repositório.

[![GitHub](https://img.shields.io/badge/GitHub-Gegeu--sp-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Gegeu-sp)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Argeu%20Rodrigues-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://br.linkedin.com/in/argeu-rodrigues-9a6b7174)
