# Data Model: VoluMetric (`001-workout-volume-tracking`)

**Date**: 2026-12-07 | **Spec**: [spec.md](spec.md) | **Constitution**: [constitution.md](../../.specify/memory/constitution.md)

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    STUDENTS ||--o{ WORKOUT_SESSIONS : "possui"
    WORKOUT_SESSIONS ||--|{ WORKOUT_EXERCISES : "contém"

    STUDENTS {
        uuid id PK
        varchar student_code UK
        varchar full_name
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    EXERCISE_MUSCLE_MAPPINGS {
        uuid id PK
        varchar exercise_keyword UK
        varchar muscle_group
        boolean default_include_in_volume
        timestamptz created_at
    }

    WORKOUT_SESSIONS {
        uuid id PK
        uuid student_id FK
        date workout_date
        varchar split_label
        varchar cycle_reference
        text structure_image_url
        text execution_image_url
        jsonb raw_ai_response
        integer total_sets
        integer total_reps
        numeric total_tonnage
        timestamptz created_at
    }

    WORKOUT_EXERCISES {
        uuid id PK
        uuid session_id FK
        integer sequence_order
        varchar exercise_name
        varchar equipment
        varchar exercise_type
        varchar muscle_group
        boolean include_in_volume
        integer sets
        integer reps_per_set
        numeric load_kg
        integer total_reps "GENERATED STORED"
        numeric tonnage_kg "GENERATED STORED"
    }
```

## 2. Canonical PostgreSQL 16 Schema (DDL)

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Cadastro de Alunos
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_code VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(180) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_students_code_nonempty CHECK (LENGTH(TRIM(student_code)) > 0),
    CONSTRAINT chk_students_name_nonempty CHECK (LENGTH(TRIM(full_name)) > 0)
);

-- Garante unicidade case-insensitive do código do aluno (FR-002)
CREATE UNIQUE INDEX idx_students_code_lower
    ON students (LOWER(TRIM(student_code)));

-- 2. Tabela Personalizável de Mapeamento (Exercício -> Segmento Muscular)
CREATE TABLE exercise_muscle_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exercise_keyword VARCHAR(150) UNIQUE NOT NULL,
    muscle_group VARCHAR(80) NOT NULL,
    default_include_in_volume BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_mappings_keyword_nonempty CHECK (LENGTH(TRIM(exercise_keyword)) > 0),
    CONSTRAINT chk_mappings_muscle_group CHECK (
        muscle_group IN (
            'Quadríceps',
            'Posteriores',
            'Glúteos',
            'Adutores / Abdutores',
            'Panturrilhas',
            'Peitoral',
            'Dorsais',
            'Ombros',
            'Bíceps',
            'Tríceps',
            'Core / Abdômen',
            'Cárdio / Mobilidade'
        )
    )
);

CREATE UNIQUE INDEX idx_mappings_keyword_upper
    ON exercise_muscle_mappings (UPPER(TRIM(exercise_keyword)));

-- 3. Sessões de Treino Registradas
CREATE TABLE workout_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    workout_date DATE NOT NULL DEFAULT CURRENT_DATE,
    split_label VARCHAR(50),
    cycle_reference VARCHAR(50),
    structure_image_url TEXT,
    execution_image_url TEXT,
    raw_ai_response JSONB,
    total_sets INTEGER NOT NULL DEFAULT 0 CHECK (total_sets >= 0),
    total_reps INTEGER NOT NULL DEFAULT 0 CHECK (total_reps >= 0),
    total_tonnage NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_tonnage >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 4. Exercícios da Sessão (Após Revisão Obrigatória do Usuário)
CREATE TABLE workout_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    sequence_order INTEGER NOT NULL CHECK (sequence_order >= 1),
    exercise_name VARCHAR(180) NOT NULL,
    equipment VARCHAR(120),
    exercise_type VARCHAR(50) NOT NULL DEFAULT 'Principal' CHECK (
        exercise_type IN ('Principal', 'Aquecimento', 'Cárdio', 'Desaquecimento')
    ),
    muscle_group VARCHAR(80) NOT NULL CHECK (
        muscle_group IN (
            'Quadríceps',
            'Posteriores',
            'Glúteos',
            'Adutores / Abdutores',
            'Panturrilhas',
            'Peitoral',
            'Dorsais',
            'Ombros',
            'Bíceps',
            'Tríceps',
            'Core / Abdômen',
            'Cárdio / Mobilidade'
        )
    ),
    include_in_volume BOOLEAN NOT NULL DEFAULT TRUE,
    sets INTEGER NOT NULL DEFAULT 0 CHECK (sets >= 0),
    reps_per_set INTEGER NOT NULL DEFAULT 0 CHECK (reps_per_set >= 0),
    load_kg NUMERIC(8, 2) CHECK (load_kg IS NULL OR load_kg >= 0),
    total_reps INTEGER GENERATED ALWAYS AS (sets * reps_per_set) STORED,
    tonnage_kg NUMERIC(12, 2) GENERATED ALWAYS AS (
        CASE WHEN load_kg IS NOT NULL THEN sets * reps_per_set * load_kg ELSE 0 END
    ) STORED,
    CONSTRAINT chk_exercises_name_nonempty CHECK (LENGTH(TRIM(exercise_name)) > 0)
);

-- Índices obrigatórios definidos na Constituição
CREATE INDEX idx_sessions_student_date ON workout_sessions(student_id, workout_date DESC);
CREATE INDEX idx_exercises_session ON workout_exercises(session_id);
CREATE INDEX idx_exercises_muscle ON workout_exercises(muscle_group);
```

> **Nota sobre referências de imagens (`structure_image_url`, `execution_image_url`)**: Em produção com bucket privado S3-compatível, essas colunas persistem a chave do objeto no bucket (ex.: `sessions/{studentId}/{uuid}.png`). A API converte as chaves em URLs pré-assinadas de leitura (`GET`, TTL de 15 min) ao serializar `WorkoutSessionDetail`.

## 3. Canonical Taxonomies & Seed Defaults

### 3.1 Canonical Muscle Groups (`12`)

`Quadríceps`, `Posteriores`, `Glúteos`, `Adutores / Abdutores`, `Panturrilhas`, `Peitoral`, `Dorsais`, `Ombros`, `Bíceps`, `Tríceps`, `Core / Abdômen`, `Cárdio / Mobilidade`.

### 3.2 Canonical Exercise Types (`4`)

- `Principal` (padrão `include_in_volume = true`)
- `Aquecimento` (padrão `include_in_volume = false` quando `ignoreWarmup = true`)
- `Cárdio` (padrão `include_in_volume = false` quando `ignoreWarmup = true`)
- `Desaquecimento` (padrão `include_in_volume = false` quando `ignoreWarmup = true`)

### 3.3 Cycle Rules (`7`)

`header` ("Usar padrão do cabeçalho (ex: 3x12) ou ciclo mais recente"), `ciclo1`, `ciclo2`, `ciclo3`, `ciclo4`, `ciclo5`, `ciclo6`.

### 3.4 Initial Seed Data

- **Seed de Aluno (MVP e ambiente demo)**: `student_code = '14098'`, `full_name = 'SUELI MENEZES PAIE'`, `notes = 'Condicionamento Físico — Plano Anual'`.
- **Seed de Mapeamentos (`28` regras iniciais)**:
  - `PUXADA` → `Dorsais`
  - `LAT PULL DOWN` → `Dorsais`
  - `REMADA` → `Dorsais`
  - `SUPINO` → `Peitoral`
  - `CRUCIFIXO` → `Peitoral`
  - `PEC FLY` → `Peitoral`
  - `EXTENSÃO DOS JOELHOS` → `Quadríceps`
  - `LEG EXTENSION` → `Quadríceps`
  - `AGACHAMENTO` → `Quadríceps`
  - `LEG PRESS` → `Quadríceps`
  - `ADUÇÃO DO QUADRIL` → `Adutores / Abdutores`
  - `ABDUÇÃO` → `Adutores / Abdutores`
  - `INNER THIGH` → `Adutores / Abdutores`
  - `DESENVOLVIMENTO` → `Ombros`
  - `SHOULDER PRESS` → `Ombros`
  - `ELEVAÇÃO LATERAL` → `Ombros`
  - `SWING` → `Posteriores`
  - `STIFF` → `Posteriores`
  - `FLEXÃO DE JOELHOS` → `Posteriores`
  - `ELEVAÇÃO PÉLVICA` → `Glúteos`
  - `GLÚTEO` → `Glúteos`
  - `ROSCA` → `Bíceps`
  - `TRÍCEPS` → `Tríceps`
  - `ABDOMINAL` → `Core / Abdômen`
  - `PRANCHA` → `Core / Abdômen`
  - `CAMINHAR` → `Cárdio / Mobilidade`
  - `ALONGAMENTO` → `Cárdio / Mobilidade`
  - `MOBILIDADE` → `Cárdio / Mobilidade`

## 4. Validation & Deterministic Calculation Invariants

1. **Normalização de Aluno (`FR-001`, `FR-002`)**:
   - `fullName` é convertido com `trim().toUpperCase()` na criação/edição.
   - `studentCode` é normalizado com `trim()`, validado como não vazio e único de forma case-insensitive (`LOWER(TRIM(student_code))`). Conflito retorna `HTTP 409 Conflict`.
2. **Normalização de Carga e Métricas por Exercício (`FR-019`)**:
   - `loadKg`: valores `null`, `undefined`, `''` ou `<= 0` são normalizados para `null` no banco e tratados como `0` no cálculo de tonelagem.
   - `totalReps = sets * repsPerSet` (inteiros não negativos).
   - `tonnageKg = loadKg !== null && loadKg > 0 ? sets * repsPerSet * loadKg : 0`.
3. **Agregação da Sessão (`FR-019`, `SC-002`)**:
   - Somente exercícios com `includeInVolume === true` entram nas somas de `totalSets`, `totalReps`, `totalTonnage`, `countedExercises` e `muscleGroups`.
   - `muscleGroups` é ordenado de forma decrescente por `sets` (desempate por `reps`, depois ordem alfabética).
   - Quando `totalSets === 0`, o percentual de séries por segmento deve ser `0` (nunca `NaN`).
   - Ao salvar uma sessão via `POST /api/v1/students/:studentId/sessions`, o backend executa uma transação única que: (a) valida `exercises.length >= 1` com nomes não vazios, (b) recalcula `total_sets`, `total_reps` e `total_tonnage` no servidor, (c) insere `workout_sessions` e `workout_exercises`, e (d) se `learnMappings === true`, faz upsert em `exercise_muscle_mappings` para exercícios com nome com 3+ caracteres.
4. **Resolução de Mapeamento Muscular (`FR-012`, `FR-022`)**:
   - Concatenar `haystack = "${name} ${equipment}".toUpperCase()`.
   - Percorrer `mappings` em ordem de prioridade; na primeira regra cujo `exerciseKeyword.toUpperCase()` estiver contido em `haystack`, retornar `rule.muscleGroup`.
   - Caso nenhuma regra corresponda, usar `suggested_muscle_group` se pertencer aos 12 grupos canônicos; caso contrário usar `'Quadríceps'`.

## 5. Session Lifecycle & State Transitions

```mermaid
stateDiagram-v2
    [*] --> StudentSelected: Seleciona ou cadastra aluno
    StudentSelected --> ImagesStaged: Upload Imagem 1 e/ou Imagem 2
    StudentSelected --> UnderHumanReview: Preenchimento manual (sem imagens)
    ImagesStaged --> DraftTranscription: POST /transcriptions/analyze ou /demo
    note right of DraftTranscription
        Rascunho efêmero em memória.
        NUNCA persistido em workout_sessions.
    end note
    DraftTranscription --> UnderHumanReview: Redirecionamento automático para Etapa 3
    UnderHumanReview --> UnderHumanReview: Edita séries, reps, carga, músculo, vol.
    UnderHumanReview --> PersistedSession: POST /students/:id/sessions (transação ACID)
    PersistedSession --> DashboardView: Exibe KPIs, gráfico e tabelas
    StudentSelected --> DashboardView: Seleciona sessão do histórico
    PersistedSession --> [*]: DELETE /sessions/:id (com confirmação)
```

## 6. MVP (`localStorage`) ↔ Production (`PostgreSQL`) Parity Mapping

| MVP (`localStorage`) | Campo MVP | Tabela / Coluna PostgreSQL | Observação |
| :--- | :--- | :--- | :--- |
| `volumetric_students_v1` | `id`, `code`, `fullName`, `notes`, `createdAt` | `students` (`id`, `student_code`, `full_name`, `notes`, `created_at`, `updated_at`) | Produção usa `UUID`; MVP usa prefixo `stu-*`. |
| `volumetric_workouts_v1` | `id`, `studentId`, `date`, `split`, `cycle`, `exercises[]`, `createdAt` | `workout_sessions` + `workout_exercises` | Produção adiciona `structure_image_url`, `execution_image_url`, `raw_ai_response` e colunas geradas. |
| `volumetric_mappings_v1` | `keyword`, `muscle` | `exercise_muscle_mappings` (`exercise_keyword`, `muscle_group`, `default_include_in_volume`) | Mesmas 28 regras iniciais e aprendizado automático no salvamento. |
