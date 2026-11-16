export type BusinessCriticality = 'BAIXA' | 'MEDIA' | 'ALTA' | 'VITAL';
export type DataSensitivity = 'PUBLICO' | 'INTERNO' | 'CONFIDENCIAL' | 'RESTRITO_LGPD';
export type PriorityLevel = 'P1' | 'P2' | 'P3' | 'P4';
export type RuleSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export interface TriggeredRule {
  code: string;
  title: string;
  description: string;
  impact: string;
  severity?: RuleSeverity;
  effectCode?: string;
  altersPriority?: boolean;
}

export interface CriterionBreakdown {
  indicatorCode: string;
  observedValue: string;
  normalizedValue: number;
  weight: number;
  contributionPoints: number;
}

export interface ApplicationRisk {
  /** UUID da aplicação retornado pelo backend */
  id: string;
  /** Código funcional da aplicação (ex: APP-001) */
  code: string;
  name: string;
  category: string;
  description: string;

  // Indicadores Principais
  criticalVulnerabilities: number;
  totalVulnerabilities: number;
  businessCriticality: BusinessCriticality;
  internetExposed: boolean;
  incidentHistory: number;
  userCount: number;
  daysSinceLastAudit: number;
  dataSensitivity: DataSensitivity;

  // Resultados Analíticos e Decisórios
  /** RPI vindo do backend; null quando a aplicação ainda não possui avaliação */
  rpiScore: number | null;
  /** ID numérico do cluster K-Means local (0, 1, 2) */
  clusterId: number;
  clusterName: string;
  clusterColor: string;
  /** Prioridade inicial calculada pelo RPI antes das regras; null quando ainda não avaliada */
  initialPriority?: PriorityLevel | null;
  /** Prioridade oficial vinda do backend; null quando ainda não avaliada */
  priorityLevel: PriorityLevel | null;
  priorityLabel: string;
  /** Alerta oficial de dívida técnica (R4) retornado pelo backend */
  technicalDebtAlert?: boolean;

  // Decisão Híbrida e Explicabilidade
  triggeredRules: TriggeredRule[];
  criteriaBreakdown: CriterionBreakdown[];
  keyFactors: string[];
  recommendedActions: string[];

  // Rastreabilidade de Simulação
  isSimulated?: boolean;
  originalRpiScore?: number | null;
  originalPriority?: PriorityLevel | null;
}

export interface CriteriaWeights {
  criticalVulnerabilities: number;
  totalVulnerabilities: number;
  businessCriticality: number;
  dataSensitivity: number;
  internetExposed: number;
  incidentHistory: number;
  daysSinceLastAudit: number;
  userCount: number;
}
