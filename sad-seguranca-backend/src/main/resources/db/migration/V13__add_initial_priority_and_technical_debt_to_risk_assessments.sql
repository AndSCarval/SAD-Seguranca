-- Adiciona initial_priority e technical_debt_alert na tabela risk_assessments
ALTER TABLE risk_assessments
    ADD COLUMN initial_priority VARCHAR(2),
    ADD COLUMN technical_debt_alert BOOLEAN NOT NULL DEFAULT FALSE;

-- Preenche initial_priority para avaliacoes preexistentes com o valor de priority
UPDATE risk_assessments
SET initial_priority = priority
WHERE initial_priority IS NULL;

-- Define a coluna initial_priority como NOT NULL e com constraint de validacao
ALTER TABLE risk_assessments
    ALTER COLUMN initial_priority SET NOT NULL,
    ADD CONSTRAINT chk_risk_assessments_initial_priority CHECK (initial_priority IN ('P1', 'P2', 'P3', 'P4'));
