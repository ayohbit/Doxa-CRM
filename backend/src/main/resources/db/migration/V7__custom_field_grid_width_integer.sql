ALTER TABLE custom_fields
    ALTER COLUMN grid_width TYPE INTEGER
    USING grid_width::INTEGER;
