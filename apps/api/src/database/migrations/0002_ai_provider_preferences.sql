-- Preferência ativa de provedor e modelo local (singleton id = 1)
CREATE TABLE IF NOT EXISTS ai_provider_preferences (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    provider VARCHAR(20) NOT NULL DEFAULT 'cloud' CHECK (provider IN ('cloud', 'local')),
    default_local_model VARCHAR(180),
    timeout_ms INTEGER NOT NULL DEFAULT 120000 CHECK (timeout_ms BETWEEN 5000 AND 600000),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO ai_provider_preferences (id, provider, default_local_model, timeout_ms)
VALUES (1, 'cloud', NULL, 120000)
ON CONFLICT (id) DO NOTHING;
