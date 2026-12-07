DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS pgcrypto;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 1. Cadastro de Alunos
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_code VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(180) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_students_code_nonempty CHECK (LENGTH(TRIM(student_code)) > 0),
    CONSTRAINT chk_students_name_nonempty CHECK (LENGTH(TRIM(full_name)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_code_lower
    ON students (LOWER(TRIM(student_code)));

-- 2. Tabela Personalizável de Mapeamento (Exercício -> Segmento Muscular)
CREATE TABLE IF NOT EXISTS exercise_muscle_mappings (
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

CREATE UNIQUE INDEX IF NOT EXISTS idx_mappings_keyword_upper
    ON exercise_muscle_mappings (UPPER(TRIM(exercise_keyword)));

-- 3. Sessões de Treino Registradas
CREATE TABLE IF NOT EXISTS workout_sessions (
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
CREATE TABLE IF NOT EXISTS workout_exercises (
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

CREATE INDEX IF NOT EXISTS idx_sessions_student_date
    ON workout_sessions(student_id, workout_date DESC);
CREATE INDEX IF NOT EXISTS idx_exercises_session
    ON workout_exercises(session_id);
CREATE INDEX IF NOT EXISTS idx_exercises_muscle
    ON workout_exercises(muscle_group);
