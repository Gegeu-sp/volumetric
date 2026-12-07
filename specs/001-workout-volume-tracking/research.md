# Architectural Research: VoluMetric (`001-workout-volume-tracking`)

**Date**: 2026-12-07 | **Feature**: [spec.md](spec.md) | **Constitution**: [constitution.md](../../.specify/memory/constitution.md)

## R-01: Backend Framework — NestJS 11 (TypeScript) vs. FastAPI (Python)

- **Decision**: Adotar **NestJS 11 + TypeScript sobre Node.js 24 LTS** para a API REST de produção (`apps/api`).
- **Rationale**:
  - Permite compartilhar exatamente o mesmo pacote de domínio em TypeScript (`packages/shared`) entre frontend (`apps/web`) e backend (`apps/api`), garantindo 100% de paridade determinística entre a prévia em tempo real da Tela de Revisão e a persistência/auditoria no servidor (requisito `SC-002` e Princípio III).
  - O ambiente local atual já dispõe de `Node.js v24.22.0` e `npm 11.19.1` prontos para execução e testes imediatos, enquanto Python não está instalado nesta estação.
  - NestJS fornece injeção de dependência modular, DTOs com validação estrita (`ValidationPipe` / Zod), Swagger/OpenAPI automático e tratamento padronizado de exceções HTTP (`400`, `404`, `409`, `422`, `502`).
- **Alternatives considered**:
  - **FastAPI (Python 3.11+)**: Excelente opção caso seja necessário pré-processamento avançado de imagens com OpenCV (recorte automático de colunas, deskewing). Ficou documentado como evolução futura via microserviço especializado de pré-processamento, sem duplicar regras de negócio nem atrasar o núcleo da aplicação.
  - **Fastify puro**: Mais leve, porém exigiria estruturar manualmente DI, módulos, validação e geração OpenAPI que o NestJS já entrega de forma coesa.

## R-02: Frontend de Produção — React 19 + Vite + TypeScript vs. Next.js

- **Decision**: Adotar **React 19 + Vite + TypeScript + Tailwind CSS + Chart.js (`chart.js` + `react-chartjs-2`) + `lucide-react`** em `apps/web`.
- **Rationale**:
  - O VoluMetric é uma aplicação operacional interativa em 4 etapas (`Aluno -> Imagens -> Revisão -> Dashboard`), sem necessidade de SSR/SSG para indexação pública (SEO) nem rotas de marketing.
  - Vite oferece build rápido, configuração enxuta e paridade visual/comportamental 1:1 com o MVP estático (`Tailwind CSS` + `Chart.js` + `Lucide`), além de consumir diretamente `@volumetric/shared`.
- **Alternatives considered**:
  - **Next.js (App Router)**: Adiciona complexidade de Server Components, roteamento híbrido e acoplamento de runtime sem benefício claro para um fluxo SPA autenticado/operacional.
  - **Recharts**: Alternativa válida em React, porém manter `Chart.js` preserva fidelidade visual direta com o gráfico horizontal interativo do MVP (`Séries` / `Reps` / `Tonelagem`).

## R-03: Persistência e Fidelidade de Schema — PostgreSQL 16 + Drizzle ORM + Migrações SQL

- **Decision**: Adotar **PostgreSQL 16** com **Drizzle ORM (`drizzle-orm/node-postgres` + `pg`)** e migrações SQL versionadas (`drizzle-kit` + SQL explícito para invariantes nativos).
- **Rationale**:
  - A Constituição (Princípio III e Modelo Relacional Canônico) exige colunas geradas armazenadas (`total_reps INTEGER GENERATED ALWAYS AS (sets * reps_per_set) STORED` e `tonnage_kg NUMERIC(12,2) GENERATED ALWAYS AS (...) STORED`), coluna `JSONB` (`raw_ai_response`), `UUID DEFAULT gen_random_uuid()`, `ON DELETE CASCADE`, índice único case-insensitive em `student_code` e índices explícitos (`idx_sessions_student_date`, `idx_exercises_session`, `idx_exercises_muscle`).
  - Migrações SQL explícitas combinadas ao Drizzle preservam 100% da DDL canônica sem limitações de abstração, mantendo tipagem estrita das queries em TypeScript e transações ACID ao salvar sessões revisadas e aprender mapeamentos.
- **Alternatives considered**:
  - **Prisma ORM**: Exige workarounds manuais em `schema.prisma` para `GENERATED ALWAYS AS ... STORED` e índices funcionais (`LOWER(TRIM(student_code))`), além de gerar runtime binário adicional.
  - **TypeORM**: Maior verbosidade e menor previsibilidade na evolução de migrações para colunas computadas.

## R-04: Armazenamento de Imagens S3-Compatível e Adaptador Local

- **Decision**: Implementar interface `StorageProvider` no backend com driver padrão **S3-compatível (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`)** e driver alternativo `local` para desenvolvimento offline sem Docker/nuvem.
- **Rationale**:
  - O frontend solicita URL pré-assinada (`POST /api/v1/uploads/presign`) informando `slot` (`1 | 2`), `mimeType` (`image/png`, `image/jpeg`, `image/webp`) e `sizeBytes` (limite de `10 MB`). O upload binário ocorre diretamente para o bucket (AWS S3, Cloudflare R2, Google Cloud Storage ou MinIO local) sem trafegar arquivos pesados em base64 pelo servidor de aplicação.
  - Ao consultar sessões ou abrir a conferência na Revisão, o backend gera URLs pré-assinadas de leitura (`GET`) com expiração curta (`15 minutos`), mantendo o bucket privado.
  - O driver `local` armazena temporariamente em diretório local protegido apenas em desenvolvimento quando `STORAGE_DRIVER=local`.
- **Alternatives considered**:
  - **Upload multipart direto pela API NestJS**: Aumenta consumo de memória e largura de banda do servidor backend, prejudicando escalabilidade horizontal.
  - **Salvar imagens em base64 no PostgreSQL**: Infla o banco relacional e viola o modelo canônico baseado em `structure_image_url` e `execution_image_url`.

## R-05: Integração Multimodal com Gemini 3 Flash (`gemini-3-flash-preview`)

- **Decision**: Encapsular chamadas de visão computacional no backend via SDK oficial **`@google/genai`** apontando para o modelo **`gemini-3-flash-preview`** com `responseMimeType: "application/json"` e `responseSchema` derivado de `contracts/vision-transcription.schema.json`.
- **Rationale**:
  - Atende ao Princípio VI (segredo `GEMINI_API_KEY` nunca exposto ao navegador em produção) e ao Princípio II (Structured Outputs validados por Schema + persistência de `raw_ai_response` em `JSONB` para auditoria).
  - O backend lê as imagens do storage via `objectKey`, envia ambas no mesmo turno multimodal junto às regras de ciclo (`header` ou `ciclo1`..`ciclo6`) e à taxonomia canônica de 12 grupos musculares, e executa política de retry exponencial (4 tentativas: `1s`, `2s`, `4s`, `8s` + jitter) para `HTTP 429` e `5xx`.
  - O endpoint retorna apenas um rascunho efêmero (`TranscriptionDraftResponse`) sem gravar nada em `workout_sessions` ou `workout_exercises`, garantindo a Revisão Humana Obrigatória (Princípio I).
  - Um endpoint dedicado `POST /api/v1/transcriptions/demo` fornece fixture determinística fiel às duas telas de academia para verificação offline.
- **Alternatives considered**:
  - **Chamada direta do navegador à API Gemini**: Aceitável apenas no MVP estático com chave informada em sessão pelo avaliador; proibida em produção pela Constituição.
  - **OCR tradicional (Tesseract / Textract)**: Não resolve cruzamento semântico entre tabela de estrutura (Imagem 1) e janela de ciclos (Imagem 2).

## R-06: Núcleo Compartilhado de Quantificação e Mapeamento (`packages/shared`)

- **Decision**: Centralizar no pacote `@volumetric/shared` as constantes canônicas (`MUSCLE_GROUPS`, `EXERCISE_TYPES`, `DEFAULT_MAPPINGS`, `DEMO_TRANSCRIPTION_FIXTURE`), os schemas Zod e as funções puras `calculateWorkoutMetrics`, `matchMuscleGroup` e `normalizeExerciseType`.
- **Rationale**:
  - Garante zero divergência numérica (`SC-002`) entre prévia na Tela de Revisão (`apps/web`), cálculo e gravação transacional (`apps/api`), colunas geradas do PostgreSQL, gráficos do Dashboard e resumo textual copiado.
  - A resolução de segmento muscular aplica prioridade estrita: (1) regra em `exercise_muscle_mappings` por substring case-insensitive sobre `"${name} ${equipment}"`; (2) `suggested_muscle_group` válido da IA; (3) fallback canônico `"Quadríceps"`.
- **Alternatives considered**:
  - **Duplicar lógica de cálculo entre frontend e backend**: Risco elevado de regressão e divergência de arredondamento/tratamento de `load_kg = null | 0`.

## R-07: Estratégia de Entrega Incremental (Fase A MVP Estático → Fase B Produção)

- **Decision**: Organizar o repositório com entrega explícita em duas fases convergentes:
  - **Fase A (`mvp/index.html`)**: Aplicação estática zero-atrito (HTML/JS puro + Tailwind CDN + Chart.js CDN + Lucide + `localStorage`) implementando integralmente o fluxo de 4 etapas, dicionário editável, modo demo offline, entrada manual e integração opcional com Gemini em sessão (sem chaves hardcoded).
  - **Fase B (Monorepo Produção)**: Workspaces npm (`packages/shared`, `apps/api`, `apps/web`) + `infra/docker-compose.yml` (PostgreSQL 16 + MinIO) mantendo paridade funcional completa com migração limpa de modelo e regras.
- **Rationale**: Permite demonstração e validação imediata de UX em navegador sem infraestrutura, enquanto constrói a arquitetura completa de produção com contratos formais e testes automatizados.
- **Alternatives considered**:
  - **Construir apenas o HTML estático**: Não atende persistência durável multi-dispositivo, armazenamento seguro S3, auditoria `JSONB` nem proteção de credenciais em produção.
  - **Pular o MVP estático**: Perde a capacidade de validação instantânea sem banco/Docker exigida pela arquitetura inicial.

## R-08: Segurança, Privacidade e Estratégia de Testes

- **Decision**:
  - **Segurança**: `helmet` no NestJS, CORS restrito por `WEB_ORIGIN`, validação rigorosa de tamanho/MIME no upload, escape explícito de HTML/XSS no MVP e renderização declarativa React em produção, sem logs de chaves ou dados sensíveis. Preparar `TrainerAuthGuard` configurável por variável de ambiente (`AUTH_MODE=disabled|bearer` para dev local vs. produção).
  - **Testes**: **Vitest** para testes unitários determinísticos (`packages/shared`) e de componentes React (`apps/web`), **Ajv** para testes de contrato do JSON Schema de visão, e **Vitest + Supertest** para testes de integração da API (`apps/api`) contra PostgreSQL de teste (com mock do cliente Gemini e storage local/S3).
- **Rationale**: Cobre todos os portões da Constituição (`Testes do Núcleo Analítico`, `Validação de Contrato e Migrações`, `Testabilidade Offline`) usando uma única stack de testes rápida em Node.js/TypeScript.
- **Alternatives considered**:
  - **Jest no backend + Vitest no frontend**: Dois runners distintos aumentam configuração sem ganho funcional frente ao Vitest unificado.
