CREATE TABLE simulations (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL,
    user_id UUID NOT NULL,
    base_assessment_id UUID NOT NULL,
    simulated_rpi NUMERIC(5,1) NOT NULL,
    simulated_priority VARCHAR(2) NOT NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    applied_at TIMESTAMP WITHOUT TIME ZONE,
    CONSTRAINT fk_simulations_application FOREIGN KEY (application_id) REFERENCES applications(id),
    CONSTRAINT fk_simulations_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_simulations_base_assessment FOREIGN KEY (base_assessment_id) REFERENCES risk_assessments(id),
    CONSTRAINT chk_simulations_simulated_rpi CHECK (simulated_rpi >= 0.0 AND simulated_rpi <= 100.0),
    CONSTRAINT chk_simulations_simulated_priority CHECK (simulated_priority IN ('P1', 'P2', 'P3', 'P4'))
);

CREATE INDEX idx_simulations_application_id ON simulations(application_id);
CREATE INDEX idx_simulations_user_id ON simulations(user_id);
