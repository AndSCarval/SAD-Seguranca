import { PriorityLevel } from './application-risk.model';

export interface StatisticalSummary {
  totalApplications: number;
  assessedApplications: number;
  criticalVulnerabilitiesMean: number;
  criticalVulnerabilitiesMedian: number;
  criticalVulnerabilitiesStdDev: number;
  criticalVulnerabilitiesMax: number;
  totalVulnerabilitiesMean: number;
  
  rpiMean: number;
  rpiMedian: number;
  rpiStdDev: number;
  rpiMin: number;
  rpiMax: number;

  internetExposedCount: number;
  internetExposedPercentage: number;
  
  auditDeficitDaysMean: number;
  highDataSensitivityCount: number;
  
  priorityDistribution: {
    P1: number;
    P2: number;
    P3: number;
    P4: number;
  };
  
  clusterDistribution: {
    [clusterId: number]: number;
  };
}

export interface ClusterProfile {
  id: number;
  name: string;
  code: string;
  description: string;
  color: string;
  bgColor: string;
  borderColor: string;
  appCount: number;
  centroid: {
    criticalVulnNorm: number;
    businessCritNorm: number;
    internetExposedNorm: number;
    dataSensitivityNorm: number;
  };
  characteristics: string[];
  recommendedPosture: string;
}

export interface DecisionExplanation {
  applicationId: string;
  applicationName: string;
  rpiScore: number;
  finalPriority: PriorityLevel;
  cluster: ClusterProfile;
  contributingFactors: {
    factor: string;
    value: string | number;
    normalizedScore: number;
    weightPercentage: number;
    contributionPoints: number;
  }[];
  activeRules: {
    code: string;
    title: string;
    impact: string;
    overridesPriority: boolean;
  }[];
  strategicAdvice: string;
}
