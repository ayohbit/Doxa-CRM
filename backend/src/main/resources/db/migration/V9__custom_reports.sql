CREATE TABLE custom_reports (
    id              UUID PRIMARY KEY,
    license_id      UUID NOT NULL REFERENCES licenses (id),
    name            VARCHAR(120) NOT NULL,
    description     TEXT,
    target_object   VARCHAR(80) NOT NULL,
    selected_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    filters         JSONB NOT NULL DEFAULT '[]'::jsonb,
    group_by        VARCHAR(80),
    aggregation     VARCHAR(12) NOT NULL DEFAULT 'count',
    aggregate_field VARCHAR(80),
    chart_type      VARCHAR(12) NOT NULL DEFAULT 'table',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_custom_reports_aggregation CHECK (aggregation IN ('count', 'sum')),
    CONSTRAINT ck_custom_reports_chart_type CHECK (chart_type IN ('table', 'bar', 'line', 'pie'))
);

CREATE INDEX idx_custom_reports_license_updated
    ON custom_reports (license_id, updated_at DESC);
