CREATE TABLE risk_weights (
    id UUID PRIMARY KEY,
    methodology_version_id UUID NOT NULL,
    indicator_code VARCHAR(50) NOT NULL,
    weight NUMERIC(5,4) NOT NULL,
    CONSTRAINT fk_risk_weights_methodology_version FOREIGN KEY (methodology_version_id) REFERENCES methodology_versions(id) ON DELETE CASCADE,
    CONSTRAINT uk_risk_weights_version_indicator UNIQUE (methodology_version_id, indicator_code),
    CONSTRAINT chk_risk_weights_weight CHECK (weight >= 0)
);
