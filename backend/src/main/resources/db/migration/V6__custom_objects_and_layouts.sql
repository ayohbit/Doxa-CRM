CREATE TABLE custom_objects (
    id              UUID PRIMARY KEY,
    license_id      UUID NOT NULL REFERENCES licenses (id),
    name            VARCHAR(80) NOT NULL,
    label           VARCHAR(120) NOT NULL,
    plural_label    VARCHAR(120) NOT NULL,
    icon            VARCHAR(80) NOT NULL,
    menu_order      INTEGER NOT NULL DEFAULT 0,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_custom_objects_license_name UNIQUE (license_id, name)
);

CREATE INDEX idx_custom_objects_license_id ON custom_objects (license_id);

CREATE TABLE custom_fields (
    id              UUID PRIMARY KEY,
    object_id       UUID NOT NULL REFERENCES custom_objects (id) ON DELETE CASCADE,
    field_key       VARCHAR(80) NOT NULL,
    label           VARCHAR(120) NOT NULL,
    field_type      VARCHAR(20) NOT NULL,
    required        BOOLEAN NOT NULL DEFAULT FALSE,
    options_json    JSONB NOT NULL DEFAULT '[]'::jsonb,
    section         VARCHAR(120) NOT NULL DEFAULT 'Details',
    position_order  INTEGER NOT NULL DEFAULT 0,
    grid_width      SMALLINT NOT NULL DEFAULT 12,
    show_in_kanban  BOOLEAN NOT NULL DEFAULT FALSE,
    show_in_table   BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_custom_fields_object_key UNIQUE (object_id, field_key),
    CONSTRAINT ck_custom_fields_grid_width CHECK (grid_width BETWEEN 1 AND 12)
);

CREATE INDEX idx_custom_fields_object_order ON custom_fields (object_id, section, position_order);

CREATE TABLE ui_layout_configs (
    id              UUID PRIMARY KEY,
    license_id      UUID NOT NULL REFERENCES licenses (id),
    page_key        VARCHAR(100) NOT NULL,
    layout_json     JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ui_layout_configs_license_page UNIQUE (license_id, page_key)
);

CREATE TABLE object_records (
    id              UUID PRIMARY KEY,
    license_id      UUID NOT NULL REFERENCES licenses (id),
    object_id       UUID NOT NULL REFERENCES custom_objects (id) ON DELETE CASCADE,
    data_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_object_records_object_created ON object_records (object_id, created_at DESC);
CREATE INDEX idx_object_records_license_id ON object_records (license_id);
