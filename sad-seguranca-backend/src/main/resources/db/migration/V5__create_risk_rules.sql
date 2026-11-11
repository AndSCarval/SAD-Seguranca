CREATE TABLE risk_rules (
    id UUID PRIMARY KEY,
    methodology_version_id UUID NOT NULL,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_risk_rules_methodology_version FOREIGN KEY (methodology_version_id) REFERENCES methodology_versions(id) ON DELETE CASCADE,
    CONSTRAINT uk_risk_rules_version_code UNIQUE (methodology_version_id, code)
);
