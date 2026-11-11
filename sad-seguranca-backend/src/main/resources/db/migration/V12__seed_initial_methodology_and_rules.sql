-- Insercao da versao inicial da metodologia de avaliacao de risco
INSERT INTO methodology_versions (id, version, description, active, created_at)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    '1.0.0',
    'Metodologia Padrao de Priorizacao de Riscos SAD-Seguranca (WSM Hibrido)',
    TRUE,
    CURRENT_TIMESTAMP
);

-- Insercao dos pesos ponderados (soma = 1.0000)
INSERT INTO risk_weights (id, methodology_version_id, indicator_code, weight)
VALUES
    ('22222222-2222-2222-2222-222222220001', '11111111-1111-1111-1111-111111111111', 'critical_vulnerabilities', 0.2500),
    ('22222222-2222-2222-2222-222222220002', '11111111-1111-1111-1111-111111111111', 'business_criticality', 0.2000),
    ('22222222-2222-2222-2222-222222220003', '11111111-1111-1111-1111-111111111111', 'data_sensitivity', 0.1500),
    ('22222222-2222-2222-2222-222222220004', '11111111-1111-1111-1111-111111111111', 'internet_exposure', 0.1000),
    ('22222222-2222-2222-2222-222222220005', '11111111-1111-1111-1111-111111111111', 'total_vulnerabilities', 0.1000),
    ('22222222-2222-2222-2222-222222220006', '11111111-1111-1111-1111-111111111111', 'incident_history', 0.1000),
    ('22222222-2222-2222-2222-222222220007', '11111111-1111-1111-1111-111111111111', 'days_since_last_audit', 0.0500),
    ('22222222-2222-2222-2222-222222220008', '11111111-1111-1111-1111-111111111111', 'user_count', 0.0500);

-- Insercao das quatro regras de salvaguarda existentes no frontend
INSERT INTO risk_rules (id, methodology_version_id, code, name, description, active)
VALUES
    (
        '33333333-3333-3333-3333-333333330001',
        '11111111-1111-1111-1111-111111111111',
        'R1',
        'Hard Stop LGPD',
        'Aplicacoes expostas a Internet com dados RESTRITO_LGPD e vulnerabilidades criticas ativas sao forcadas diretamente para prioridade maxima P1.',
        TRUE
    ),
    (
        '33333333-3333-3333-3333-333333330002',
        '11111111-1111-1111-1111-111111111111',
        'R2',
        'Audit overdue',
        'Aplicacoes com criticidade de negocio VITAL e mais de 180 dias sem auditoria formal tem sua prioridade elevada em um nivel (drift regulatorio).',
        TRUE
    ),
    (
        '33333333-3333-3333-3333-333333330003',
        '11111111-1111-1111-1111-111111111111',
        'R3',
        'Low impact',
        'Aplicacoes de rede interna com dados PUBLICO e ate 100 usuarios tem prioridade limitada ao teto P4, preservando verba operacional.',
        TRUE
    ),
    (
        '33333333-3333-3333-3333-333333330004',
        '11111111-1111-1111-1111-111111111111',
        'R4',
        'Technical debt',
        'Aplicacoes com 15 ou mais vulnerabilidades totais geram alerta de divida tecnica e ampla superficie de exposicao.',
        TRUE
    );
