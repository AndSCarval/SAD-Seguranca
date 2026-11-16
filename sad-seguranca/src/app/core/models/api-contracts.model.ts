import { BusinessCriticality, DataSensitivity, PriorityLevel } from './application-risk.model';

export type { BusinessCriticality, DataSensitivity, PriorityLevel };

/**
 * Contrato de envio para cadastro ou atualização de aplicação na API (POST/PUT /api/applications).
 */
export interface ApplicationRequest {
  code: string;
  name: string;
  category?: string | null;
  businessCriticality?: BusinessCriticality | null;
  dataSensitivity?: DataSensitivity | null;
  internetExposed: boolean;
  criticalVulnerabilities: number;
  totalVulnerabilities: number;
  incidentHistory: number;
  daysSinceLastAudit: number;
  userCount: number;
}

/**
 * Contrato de retorno da aplicação pela API (GET/POST/PUT /api/applications).
 */
export interface ApplicationResponse {
  id: string;
  code: string;
  name: string;
  category?: string | null;
  businessCriticality?: BusinessCriticality | null;
  dataSensitivity?: DataSensitivity | null;
  internetExposed: boolean;
  criticalVulnerabilities: number;
  totalVulnerabilities: number;
  incidentHistory: number;
  daysSinceLastAudit: number;
  userCount: number;
  active: boolean;
}

/**
 * Contrato de envio para execução de avaliação de risco (POST /api/assessments).
 */
export interface AssessmentRequest {
  applicationId: string;
  assessedBy?: string | null;
}

/**
 * Contrato de detalhe de regra disparada retornado na avaliação de risco.
 */
export interface AssessmentRuleResponse {
  id: string;
  ruleCode: string;
  description?: string | null;
  effect?: string | null;
  createdAt: string;
}

/**
 * Contrato de critério individual da decomposição do cálculo do RPI.
 */
export interface AssessmentCriterionResponse {
  indicatorCode: string;
  observedValue: string;
  normalizedValue: number;
  weight: number;
  contributionPoints: number;
}

/**
 * Contrato de retorno da avaliação de risco pela API (GET/POST /api/assessments).
 */
export interface RiskAssessmentResponse {
  id: string;
  applicationId: string;
  assessedBy?: string | null;
  methodologyVersionId: string;
  clusterId?: string | null;
  rpiScore: number;
  initialPriority: PriorityLevel;
  priority: PriorityLevel;
  technicalDebtAlert: boolean;
  triggeredRules: AssessmentRuleResponse[];
  criteriaBreakdown: AssessmentCriterionResponse[];
  createdAt: string;
}
