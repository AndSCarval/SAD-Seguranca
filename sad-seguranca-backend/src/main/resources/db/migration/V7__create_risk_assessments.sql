CREATE TABLE risk_assessments (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL,
    assessed_by UUID,
    methodology_version_id UUID NOT NULL,
    cluster_id UUID,
    rpi_score NUMERIC(5,1) NOT NULL,
    priority VARCHAR(2) NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_risk_assessments_application FOREIGN KEY (application_id) REFERENCES applications(id),
    CONSTRAINT fk_risk_assessments_assessed_by FOREIGN KEY (assessed_by) REFERENCES users(id),
    CONSTRAINT fk_risk_assessments_methodology_version FOREIGN KEY (methodology_version_id) REFERENCES methodology_versions(id),
    CONSTRAINT fk_risk_assessments_cluster FOREIGN KEY (cluster_id) REFERENCES clusters(id),
    CONSTRAINT chk_risk_assessments_rpi_score CHECK (rpi_score >= 0.0 AND rpi_score <= 100.0),
    CONSTRAINT chk_risk_assessments_priority CHECK (priority IN ('P1', 'P2', 'P3', 'P4'))
);

CREATE INDEX idx_risk_assessments_application_id ON risk_assessments(application_id);
CREATE INDEX idx_risk_assessments_created_at ON risk_assessments(created_at);
