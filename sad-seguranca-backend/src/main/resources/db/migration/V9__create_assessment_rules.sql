CREATE TABLE assessment_rules (
    id UUID PRIMARY KEY,
    assessment_id UUID NOT NULL,
    rule_code VARCHAR(20) NOT NULL,
    description TEXT,
    effect VARCHAR(30),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_assessment_rules_assessment FOREIGN KEY (assessment_id) REFERENCES risk_assessments(id) ON DELETE CASCADE
);

CREATE INDEX idx_assessment_rules_assessment_id ON assessment_rules(assessment_id);
