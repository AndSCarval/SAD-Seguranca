CREATE TABLE methodology_versions (
    id UUID PRIMARY KEY,
    version VARCHAR(30) NOT NULL,
    description TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_methodology_versions_version UNIQUE (version)
);
