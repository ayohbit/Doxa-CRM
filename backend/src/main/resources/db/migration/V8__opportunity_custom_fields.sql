ALTER TABLE opportunities
    ADD COLUMN custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb;
