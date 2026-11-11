export type BusinessCriticality = 'BAIXA' | 'MEDIA' | 'ALTA' | 'VITAL';
export type DataSensitivity = 'PUBLICO' | 'INTERNO' | 'CONFIDENCIAL' | 'RESTRITO_LGPD';
export type PriorityLevel = 'P1' | 'P2' | 'P3' | 'P4';
export type RuleSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export interface TriggeredRule {
  code: string;
  title: string;
  description: string;
  impact: string;
  severity: RuleSeverity;
}

export interface ApplicationRisk {
  id: string;
  name: string;
  category: string;
  description: string;
  
  // Indicadores Principais
  criticalVulnerabilities: number;
  totalVulnerabilities: number;
  businessCriticality: BusinessCriticality;
  internetExposed: boolean;
  incidentHistory: number; // Incidentes nos últimos 12 meses
  userCount: number;
  daysSinceLastAudit: number;
  dataSensitivity: DataSensitivity;
  
  // Resultados Analíticos e Decisórios
  rpiScore: number;                 // Risk Priority Index (0 a 100)
  clusterId: number;               // 0, 1, 2 (K-Means)
  clusterName: string;             // Nome do Perfil
  clusterColor: string;
  priorityLevel: PriorityLevel;    // P1, P2, P3, P4
  priorityLabel: string;
  
  // Decisão Híbrida e Explicabilidade
  triggeredRules: TriggeredRule[];
  keyFactors: string[];
  recommendedActions: string[];
  
  // Rastreabilidade de Simulação
  isSimulated?: boolean;
  originalRpiScore?: number;
  originalPriority?: PriorityLevel;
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
