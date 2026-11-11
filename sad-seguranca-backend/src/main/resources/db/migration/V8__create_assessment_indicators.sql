CREATE TABLE assessment_indicators (
    assessment_id UUID PRIMARY KEY,
    critical_vulnerabilities INTEGER NOT NULL DEFAULT 0,
    business_criticality VARCHAR(20),
    data_sensitivity VARCHAR(30),
    internet_exposed BOOLEAN NOT NULL DEFAULT FALSE,
    total_vulnerabilities INTEGER NOT NULL DEFAULT 0,
    incident_history INTEGER NOT NULL DEFAULT 0,
    days_since_last_audit INTEGER NOT NULL DEFAULT 0,
    user_count INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT fk_assessment_indicators_assessment FOREIGN KEY (assessment_id) REFERENCES risk_assessments(id) ON DELETE CASCADE,
    CONSTRAINT chk_assessment_indicators_critical_vulns CHECK (critical_vulnerabilities >= 0),
    CONSTRAINT chk_assessment_indicators_total_vulns CHECK (total_vulnerabilities >= 0),
    CONSTRAINT chk_assessment_indicators_incident_history CHECK (incident_history >= 0),
    CONSTRAINT chk_assessment_indicators_audit_days CHECK (days_since_last_audit >= 0),
    CONSTRAINT chk_assessment_indicators_user_count CHECK (user_count >= 0),
    CONSTRAINT chk_assessment_indicators_business_criticality CHECK (business_criticality IS NULL OR business_criticality IN ('BAIXA', 'MEDIA', 'ALTA', 'VITAL')),
    CONSTRAINT chk_assessment_indicators_data_sensitivity CHECK (data_sensitivity IS NULL OR data_sensitivity IN ('PUBLICO', 'INTERNO', 'CONFIDENCIAL', 'RESTRITO_LGPD'))
);
