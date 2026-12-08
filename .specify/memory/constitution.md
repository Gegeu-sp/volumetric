# VoluMetric Constitution

## Core Principles

### I. Revisão Humana Obrigatória (Human-in-the-Loop — INEGOCIÁVEL)

Nenhuma transcrição de treino produzida por IA DEVE ser persistida no histórico do aluno ou contabilizada no Dashboard de Volume sem validação explícita do profissional na Tela de Revisão (Etapa 3).

- A Tela de Revisão DEVE permitir editar metadados da sessão (`workout_date`, `split_label`, `cycle_reference`) e cada exercício (`name`, `equipment`, `type`, `muscle_group`, `sets`, `reps_per_set`, `load_kg`, `include_in_volume`), bem como adicionar ou remover linhas.
- Quando houver imagens enviadas, a Tela de Revisão DEVE oferecer visualização de conferência das capturas originais durante a validação.
- O fluxo DEVE sempre disponibilizar preenchimento manual como alternativa funcional caso o serviço de visão esteja indisponível ou o usuário não possua imagens.

*Justificativa*: Telas de sistemas de academia apresentam tabelas densas, colunas mescladas, abreviações e múltiplos ciclos; a validação humana impede erros silenciosos de transcrição e assegura confiabilidade técnica das métricas.

### II. Contrato Estruturado e Desacoplamento da Visão Computacional

A transcrição visual DEVE utilizar LLM multimodal em nuvem (`gemini-3-flash-preview` ou sucessor formalmente homologado) OU provedor local autorizado (**Ollama local** com modelo multimodal `vision` direto ou modo híbrido offline combinando OCR local alimentando um LLM local), SEMPRE com Structured Outputs validados estritamente contra o JSON Schema canônico (`vision-transcription.schema.json`), vedado o uso de OCR baseado apenas em texto livre sem validação estruturada por schema.

- A camada de visão/extração DEVE permanecer estritamente desacoplada do Motor de Quantificação: o modelo extrai metadados e exercícios estruturados e sugere `suggested_muscle_group`, mas NÃO DEVE ser fonte de verdade para totais de séries, repetições ou tonelagem.
- A extração DEVE suportar cruzamento semântico entre duas entradas complementares (Imagem 1 / texto de estrutura e Imagem 2 / texto de execução/ciclos/séries/repetições/cargas) respeitando a regra de ciclo selecionada pelo usuário.
- No modo de privacidade local (`provider = 'local'`), imagens e textos de fichas de alunos NÃO DEVEM ser enviados a serviços externos em nuvem.
- Em ambiente de produção com backend, o retorno bruto da IA DEVE ser persistido em `workout_sessions.raw_ai_response` (`JSONB`) para auditoria e diagnóstico, registrando provedor, modelo e modo de extração utilizados.
- Integrações com a API em nuvem DEVEM implementar tratamento de falhas transitórias (`HTTP 429` e `5xx`) com retentativas e backoff exponencial, e integrações locais DEVEM aplicar timeouts configuráveis, cancelamento seguro e fallback claro ao usuário em caso de indisponibilidade ou violação do schema.

*Justificativa*: O contrato JSON tipado isola o domínio analítico de variações entre provedores em nuvem e modelos locais, garante privacidade offline quando desejado e assegura rastreabilidade completa de cada transcrição.

### III. Quantificação Determinística de Volume

Todas as métricas de volume DEVEM ser calculadas de maneira determinística, reproduzível e exclusiva a partir dos exercícios marcados com `include_in_volume = true`.

- Para cada exercício: `total_reps = sets * reps_per_set`.
- Para cada exercício: `tonnage_kg = sets * reps_per_set * load_kg` quando `load_kg` for informado e maior que zero; quando `load_kg` for nulo, ausente ou zero, `tonnage_kg` DEVE ser `0`.
- Totais da sessão (`total_sets`, `total_reps`, `total_tonnage`) e agregados por segmento muscular DEVEM corresponder exatamente à soma dos exercícios contabilizados, mantendo consistência idêntica entre prévia da revisão, persistência, gráficos e relatórios exportados.
- Exercícios do tipo `Aquecimento`, `Cárdio` e `Desaquecimento` DEVEM iniciar com `include_in_volume = false` quando a opção automática estiver ativa, permanecendo registrados na sessão com indicação visual de exclusão do volume.
- No banco PostgreSQL, `total_reps` e `tonnage_kg` em `workout_exercises` DEVEM ser mantidos como colunas geradas (`GENERATED ALWAYS AS ... STORED`).

*Justificativa*: Elimina divergências numéricas entre interface, banco de dados e relatórios enviados ao aluno ou equipe técnica.

### IV. Mapeamento Muscular Personalizável e Taxonomia Canônica

Todo exercício DEVE ser classificado em exatamente um segmento muscular da taxonomia canônica do sistema: `Quadríceps`, `Posteriores`, `Glúteos`, `Adutores / Abdutores`, `Panturrilhas`, `Peitoral`, `Dorsais`, `Ombros`, `Bíceps`, `Tríceps`, `Core / Abdômen` e `Cárdio / Mobilidade`.

- A resolução automática de segmento muscular DEVE consultar prioritariamente o dicionário personalizável (`exercise_muscle_mappings`) por correspondência case-insensitive de palavras-chave sobre nome e equipamento do exercício, recorrendo à sugestão da IA (`suggested_muscle_group`) apenas quando não houver regra cadastrada.
- O usuário DEVE poder criar, editar e remover regras de mapeamento muscular a qualquer momento.
- Ao salvar uma sessão revisada com o aprendizado habilitado, ajustes de segmento muscular realizados pelo usuário DEVEM atualizar ou enriquecer o dicionário de mapeamento para futuras transcrições.

*Justificativa*: Academias utilizam nomenclaturas e equipamentos próprios; um dicionário personalizável e evolutivo reduz retrabalho e padroniza séries históricas.

### V. Integridade Relacional e Jornada Guiada em 4 Etapas

Toda sessão de treino DEVE pertencer a um aluno cadastrado, identificado por código único (`student_code`), garantindo histórico cronológico íntegro e exclusão controlada em cascata (`ON DELETE CASCADE`).

- A experiência principal DEVE organizar-se em 4 etapas sequenciais com guardas de navegação: (1) Aluno e Histórico → (2) Upload de Imagens e Regras de Transcrição → (3) Revisão Obrigatória → (4) Dashboard de Volume.
- Não DEVE ser possível avançar para upload sem aluno selecionado, para revisão sem rascunho de exercícios ou para o dashboard sem sessão ativa salva/selecionada.
- O Dashboard de Volume DEVE apresentar KPIs globais (séries, repetições, tonelagem e grupamentos ativos), visualização comparativa alternável por métrica (`Séries`, `Reps`, `Tonelagem`), tabela resumida por segmento muscular, detalhamento por exercício e recursos de exportação (cópia de resumo textual e impressão/PDF limpa).

*Justificativa*: Garante fluidez operacional para treinadores e impede registros órfãos ou sessões incompletas.

### VI. Evolução Incremental (MVP → Produção) e Segurança por Padrão

A arquitetura DEVE suportar entrega incremental sem reescrita de domínio: o MVP inicial pode executar em cliente estático (HTML/JS puro, Tailwind CSS, Chart.js e `localStorage`) para validação imediata, evoluindo de forma limpa para a stack completa de produção.

- Chaves de API (incluindo credenciais Gemini), senhas de banco e segredos de armazenamento NUNCA DEVEM ser versionados em código-fonte nem expostos no frontend em ambiente de produção; toda chamada ao motor de visão em produção DEVE ser mediada pela API backend.
- Imagens enviadas em produção DEVEM ser armazenadas em bucket S3-compatível com acesso restrito via URLs pré-assinadas com expiração definida.
- Toda entrada textual de usuário ou saída da IA renderizada em HTML DEVE ser sanitizada/escapada contra XSS, e dados pessoais de alunos (`full_name`, `student_code`, observações) DEVEM ser protegidos por controle de acesso adequado ao ambiente de implantação.

*Justificativa*: Viabiliza prototipação sem atrito mantendo um caminho seguro e disciplinado para operação multiusuário em produção.

## Arquitetura Técnica e Contratos de Dados

### Stack Tecnológica

- **MVP Inicial (Validação Rápida)**: SPA em HTML/JS puro + Tailwind CSS + Chart.js + ícones Lucide + persistência local (`localStorage`) + modo de demonstração offline fiel às telas de academia.
- **Frontend (Produção)**: React (Next.js ou Vite) + TypeScript + Tailwind CSS + Chart.js ou Recharts.
- **Backend (Produção)**: API REST em Python (FastAPI, recomendada quando houver evolução de pré-processamento de imagens/OpenCV) ou Node.js (NestJS ou Fastify, recomendada para unificar TypeScript ponta a ponta).
- **Banco de Dados (Produção)**: PostgreSQL com integridade referencial, colunas geradas para métricas de exercício e `JSONB` para auditoria das respostas de IA.
- **Armazenamento de Imagens (Produção)**: Bucket S3-compatível (AWS S3, Cloudflare R2 ou Google Cloud Storage) com URLs pré-assinadas.
- **Motor de Visão / OCR**: Gemini 3 Flash (`gemini-3-flash-preview`) em nuvem com `responseMimeType: "application/json"` e `responseSchema` estrito, ou **Ollama local** (`vision` direto ou modo híbrido offline com OCR local via `tesseract.js` alimentando LLM local sob o mesmo JSON Schema + benchmark comparativo sequencial).

### Modelo Relacional Canônico (PostgreSQL)

As entidades centrais e seus invariantes estruturais são:

- `students`: `id (UUID PK)`, `student_code (VARCHAR(50) UNIQUE NOT NULL)`, `full_name (VARCHAR(180) NOT NULL)`, `notes (TEXT)`, `created_at`, `updated_at`.
- `exercise_muscle_mappings`: `id (UUID PK)`, `exercise_keyword (VARCHAR(150) UNIQUE NOT NULL)`, `muscle_group (VARCHAR(80) NOT NULL)`, `default_include_in_volume (BOOLEAN DEFAULT TRUE)`, `created_at`.
- `workout_sessions`: `id (UUID PK)`, `student_id (UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE)`, `workout_date (DATE NOT NULL DEFAULT CURRENT_DATE)`, `split_label (VARCHAR(50))`, `cycle_reference (VARCHAR(50))`, `structure_image_url (TEXT)`, `execution_image_url (TEXT)`, `raw_ai_response (JSONB)`, `total_sets`, `total_reps`, `total_tonnage`, `created_at`.
- `workout_exercises`: `id (UUID PK)`, `session_id (UUID NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE)`, `sequence_order (INTEGER NOT NULL)`, `exercise_name (VARCHAR(180) NOT NULL)`, `equipment (VARCHAR(120))`, `exercise_type (VARCHAR(50) NOT NULL DEFAULT 'Principal')`, `muscle_group (VARCHAR(80) NOT NULL)`, `include_in_volume (BOOLEAN NOT NULL DEFAULT TRUE)`, `sets (INTEGER NOT NULL DEFAULT 0)`, `reps_per_set (INTEGER NOT NULL DEFAULT 0)`, `load_kg (NUMERIC(8,2) NULL)`, `total_reps (INTEGER GENERATED ALWAYS AS (sets * reps_per_set) STORED)`, `tonnage_kg (NUMERIC(12,2) GENERATED ALWAYS AS (CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END) STORED)`.
- **Índices Obrigatórios**: `idx_sessions_student_date` em `workout_sessions(student_id, workout_date DESC)`, `idx_exercises_session` em `workout_exercises(session_id)` e `idx_exercises_muscle` em `workout_exercises(muscle_group)`.

### Contrato JSON da Camada de Visão

Toda resposta da etapa de transcrição visual DEVE conformar-se ao objeto estruturado contendo:

- `metadata`: `detected_student_name`, `detected_student_code`, `workout_split`, `cycle_detected`, `confidence_notes`.
- `exercises[]`: lista ordenada contendo `sequence`, `name`, `equipment`, `type` (`Principal`, `Aquecimento`, `Cárdio`, `Desaquecimento`), `sets` (inteiro), `reps` (inteiro), `load_kg` (numérico ou `null` quando não informado/zero), `suggested_muscle_group` (valor da taxonomia canônica), `include_in_volume` (booleano) e `notes`.

## Fluxo de Desenvolvimento e Portões de Qualidade

- **Conformidade Spec-Driven**: Toda nova funcionalidade DEVE passar por especificação (`/speckit-specify`), plano técnico (`/speckit-plan`) e lista de tarefas (`/speckit-tasks`) verificadas contra esta Constituição antes da implementação.
- **Testes do Núcleo Analítico**: O Motor de Quantificação (cálculo de séries, repetições, tonelagem com carga nula/presente e filtragem por `include_in_volume`) e o motor de mapeamento muscular DEVEM possuir testes automatizados cobrindo casos normais e de borda.
- **Validação de Contrato e Migrações**: Alterações no JSON Schema da IA ou no esquema PostgreSQL DEVEM incluir testes de contrato e estratégia explícita de migração sem perda de histórico.
- **Testabilidade Offline**: O sistema DEVE preservar fixtures/dados de demonstração representativos das telas de academia para permitir verificação completa do fluxo sem depender de chamadas externas à API de visão.
- **Qualidade de Interface e Localização**: A interface DEVE adotar localização `pt-BR` (formatação de datas `DD/MM/AAAA` e números decimais), layout responsivo e regras `@media print` que ocultem controles auxiliares (`.no-print`) na exportação em PDF/impressão.

## Governance

Esta Constituição tem precedência sobre convenções informais, protótipos avulsos e decisões pontuais de implementação no projeto VoluMetric.

- **Procedimento de Emenda**: Qualquer alteração nesta Constituição DEVE ser realizada via `/speckit-constitution`, documentando motivação, impacto em artefatos dependentes e atualização do Sync Impact Report no cabeçalho do arquivo (que DEVE ser removido antes do commit final após revisão humana).
- **Política de Versionamento (SemVer)**:
  - `MAJOR`: remoções ou redefinições incompatíveis de princípios fundamentais, fórmulas de quantificação ou contratos estruturais de dados/IA.
  - `MINOR`: adição de novos princípios, novas seções normativas ou expansão material de arquitetura e governança.
  - `PATCH`: esclarecimentos textuais, correções ortográficas e refinamentos não semânticos.
- **Revisão de Conformidade**: Todo plano técnico, pull request e auditoria (`/speckit-analyze`) DEVE verificar explicitamente o cumprimento dos Princípios I a VI. Qualquer exceção temporária ou complexidade adicional DEVE ser justificada formalmente no artefato de plano correspondente.

**Version**: 1.1.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-08
