CREATE TABLE IF NOT EXISTS pessoas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    license_id      UUID NOT NULL REFERENCES licenses (id) ON DELETE CASCADE,
    nome            VARCHAR(255) NOT NULL,
    cpf             VARCHAR(14) NOT NULL,
    data_nascimento DATE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT uq_pessoas_license_cpf UNIQUE (license_id, cpf)
);

CREATE INDEX IF NOT EXISTS idx_pessoas_license
    ON pessoas (license_id);

CREATE TABLE IF NOT EXISTS direitos_creditorios (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    license_id              UUID NOT NULL REFERENCES licenses (id) ON DELETE CASCADE,
    credor_id               UUID NOT NULL REFERENCES pessoas (id) ON DELETE RESTRICT,
    processo_originario     VARCHAR(100) NOT NULL,
    cumprimento_sentenca    VARCHAR(100),
    honorarios_contratuais  NUMERIC(15, 2) DEFAULT 0.00,
    honorarios_sucumbencia  NUMERIC(15, 2) DEFAULT 0.00,
    created_at              TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at              TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_direitos_creditorios_license
    ON direitos_creditorios (license_id);

CREATE INDEX IF NOT EXISTS idx_direitos_creditorios_credor
    ON direitos_creditorios (credor_id);
