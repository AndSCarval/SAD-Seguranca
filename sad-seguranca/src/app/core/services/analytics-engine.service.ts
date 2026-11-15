import { Injectable } from '@angular/core';
import { ApplicationRisk, BusinessCriticality, DataSensitivity } from '../models/application-risk.model';
import { ClusterProfile, StatisticalSummary } from '../models/analytics.model';

@Injectable({
  providedIn: 'root'
})
export class AnalyticsEngineService {

  // Definição dos 3 perfis analíticos K-Means
  private readonly clusterDefinitions = [
    {
      id: 0,
      code: 'CLUSTER_PERIMETRAL',
      name: 'Perfil Perimetral Crítico',
      description: 'Sistemas com exposição à Internet pública, alto volume de vulnerabilidades críticas ativas e alto impacto de negócio.',
      color: '#ef4444',
      bgColor: 'rgba(239, 68, 68, 0.12)',
      borderColor: 'rgba(239, 68, 68, 0.4)',
      characteristics: [
        'Exposição direta à Internet',
        'Vulnerabilidades exploráveis ativas',
        'Alto impacto financeiro e de marca'
      ],
      recommendedPosture: 'Mitigação imediata, blindagem perimetral e alocação prioritária do SecOps.'
    },
    {
      id: 1,
      code: 'CLUSTER_GOVERNANCA_LGPD',
      name: 'Perfil Governança & LGPD',
      description: 'Sistemas internos corporativos custodiando dados sensíveis ou pessoais, com defasagem de auditoria ou vulnerabilidades médias acumuladas.',
      color: '#f59e0b',
      bgColor: 'rgba(245, 158, 11, 0.12)',
      borderColor: 'rgba(245, 158, 11, 0.4)',
      characteristics: [
        'Dados pessoais ou regulados (LGPD/PCI)',
        'Ambiente de rede interna / VPN',
        'Risco de conformidade e auditoria em atraso'
      ],
      recommendedPosture: 'Revisão periódica de controles, auditoria de segurança e adequação regulatória.'
    },
    {
      id: 2,
      code: 'CLUSTER_OPERACIONAL_ESTAVEL',
      name: 'Perfil Operacional Estável',
      description: 'Aplicações de suporte e consumo interno com dados não sensíveis, baixo histórico de incidentes e baixa exposição.',
      color: '#10b981',
      bgColor: 'rgba(16, 185, 129, 0.12)',
      borderColor: 'rgba(16, 185, 129, 0.4)',
      characteristics: [
        'Rede corporativa interna',
        'Dados públicos ou operacionais básicos',
        'Postura de vulnerabilidade controlada'
      ],
      recommendedPosture: 'Monitoramento contínuo em regime de manutenção preventiva padrão.'
    }
  ];

  /**
   * Normaliza os atributos da aplicação em um vetor 4D para K-Means:
   * [v_crit_norm, crit_neg_norm, internet_exp, data_sens_norm]
   */
  public extractFeatureVector(app: ApplicationRisk): number[] {
    const vCritNorm = Math.min(app.criticalVulnerabilities / 5, 1.0);
    const critNegNorm = this.mapBusinessCriticality(app.businessCriticality);
    const internetExp = app.internetExposed ? 1.0 : 0.0;
    const dataSensNorm = this.mapDataSensitivity(app.dataSensitivity);
    return [vCritNorm, critNegNorm, internetExp, dataSensNorm];
  }

  public mapBusinessCriticality(crit: BusinessCriticality): number {
    switch (crit) {
      case 'VITAL': return 1.0;
      case 'ALTA': return 0.75;
      case 'MEDIA': return 0.5;
      case 'BAIXA': return 0.25;
      default: return 0.25;
    }
  }

  public mapDataSensitivity(sens: DataSensitivity): number {
    switch (sens) {
      case 'RESTRITO_LGPD': return 1.0;
      case 'CONFIDENCIAL': return 0.75;
      case 'INTERNO': return 0.5;
      case 'PUBLICO': return 0.25;
      default: return 0.25;
    }
  }

  /**
   * Algoritmo K-Means real executado sobre o conjunto de aplicações.
   * Particiona as aplicações em K=3 clusters convergindo centróides.
   */
  public runKMeans(applications: ApplicationRisk[], k: number = 3, maxIterations: number = 30): {
    assignments: number[];
    centroids: number[][];
  } {
    if (applications.length === 0) {
      return { assignments: [], centroids: [] };
    }

    const vectors = applications.map(app => this.extractFeatureVector(app));
    const dim = vectors[0].length;

    // Centróides de ancoragem inicial representando os 3 perfis conceituais
    let centroids: number[][] = [
      [0.8, 1.0, 1.0, 0.9], // Perimetral Crítico
      [0.2, 0.7, 0.0, 0.9], // Governança / LGPD
      [0.1, 0.3, 0.0, 0.25] // Operacional Estável
    ];

    let assignments: number[] = new Array(vectors.length).fill(0);
    let changed = true;
    let iteration = 0;

    while (changed && iteration < maxIterations) {
      changed = false;
      iteration++;

      // Passo 1: Associação ao centróide mais próximo (Distância Euclidiana)
      for (let i = 0; i < vectors.length; i++) {
        let minDist = Infinity;
        let bestCluster = 0;

        for (let c = 0; c < k; c++) {
          const dist = this.euclideanDistance(vectors[i], centroids[c]);
          if (dist < minDist) {
            minDist = dist;
            bestCluster = c;
          }
        }

        if (assignments[i] !== bestCluster) {
          assignments[i] = bestCluster;
          changed = true;
        }
      }

      // Passo 2: Recálculo dos centróides
      const newCentroids: number[][] = Array.from({ length: k }, () => new Array(dim).fill(0));
      const counts: number[] = new Array(k).fill(0);

      for (let i = 0; i < vectors.length; i++) {
        const c = assignments[i];
        counts[c]++;
        for (let d = 0; d < dim; d++) {
          newCentroids[c][d] += vectors[i][d];
        }
      }

      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          for (let d = 0; d < dim; d++) {
            newCentroids[c][d] /= counts[c];
          }
          centroids[c] = newCentroids[c];
        }
      }
    }

    return { assignments, centroids };
  }

  /**
   * Atribui dinamicamente uma aplicação a um cluster com base nos centróides calculados
   */
  public assignSingleApplicationToCluster(app: ApplicationRisk, centroids: number[][]): number {
    const vector = this.extractFeatureVector(app);
    let minDist = Infinity;
    let bestCluster = 0;

    for (let c = 0; c < centroids.length; c++) {
      const dist = this.euclideanDistance(vector, centroids[c]);
      if (dist < minDist) {
        minDist = dist;
        bestCluster = c;
      }
    }

    return bestCluster;
  }

  public getClusterProfiles(applications: ApplicationRisk[], centroids: number[][]): ClusterProfile[] {
    const counts = [0, 0, 0];
    applications.forEach(app => {
      if (app.clusterId >= 0 && app.clusterId < 3) {
        counts[app.clusterId]++;
      }
    });

    return this.clusterDefinitions.map((def, idx) => {
      const centroidVec = centroids[idx] || [0, 0, 0, 0];
      return {
        ...def,
        appCount: counts[idx] || 0,
        centroid: {
          criticalVulnNorm: Math.round(centroidVec[0] * 100) / 100,
          businessCritNorm: Math.round(centroidVec[1] * 100) / 100,
          internetExposedNorm: Math.round(centroidVec[2] * 100) / 100,
          dataSensitivityNorm: Math.round(centroidVec[3] * 100) / 100
        }
      };
    });
  }

  /**
   * Sumarização Estatística em tempo real da carteira de aplicações.
   * - Indicadores cadastrais (vulnerabilidades, exposição, auditoria) consideram todas as aplicações.
   * - Métricas de RPI e distribuição por prioridade consideram somente aplicações avaliadas.
   * - Distribuição por cluster considera todas as aplicações.
   */
  public calculateStatisticalSummary(apps: ApplicationRisk[]): StatisticalSummary {
    const total = apps.length;
    if (total === 0) {
      return this.getEmptySummary();
    }

    // Vulnerabilidades Críticas (toda a carteira)
    const critVulns = apps.map(a => a.criticalVulnerabilities);
    const critMean = this.calculateMean(critVulns);
    const critMedian = this.calculateMedian(critVulns);
    const critStdDev = this.calculateStdDev(critVulns, critMean);
    const critMax = Math.max(...critVulns);

    // Total de Vulnerabilidades (toda a carteira)
    const totalVulns = apps.map(a => a.totalVulnerabilities);
    const totMean = this.calculateMean(totalVulns);

    // Apenas aplicações com avaliação oficial (rpiScore não nulo)
    const assessedApps = apps.filter(a => a.rpiScore !== null && a.rpiScore !== undefined);
    const assessedCount = assessedApps.length;

    // RPI Scores (somente avaliadas, para evitar NaN/Infinity)
    const rpiScores = assessedApps.map(a => a.rpiScore as number);
    const rpiMean = assessedCount > 0 ? this.calculateMean(rpiScores) : 0;
    const rpiMedian = assessedCount > 0 ? this.calculateMedian(rpiScores) : 0;
    const rpiStdDev = assessedCount > 0 ? this.calculateStdDev(rpiScores, rpiMean) : 0;
    const rpiMin = assessedCount > 0 ? Math.min(...rpiScores) : 0;
    const rpiMax = assessedCount > 0 ? Math.max(...rpiScores) : 0;

    // Exposição à Internet (toda a carteira)
    const exposedCount = apps.filter(a => a.internetExposed).length;
    const exposedPct = Math.round((exposedCount / total) * 100);

    // Dias sem Auditoria (toda a carteira)
    const auditDays = apps.map(a => a.daysSinceLastAudit);
    const auditMean = this.calculateMean(auditDays);

    // Dados de Alta Sensibilidade (toda a carteira)
    const highSensCount = apps.filter(a => a.dataSensitivity === 'RESTRITO_LGPD' || a.dataSensitivity === 'CONFIDENCIAL').length;

    // Distribuição por Prioridade (somente avaliadas)
    const priorityDist = { P1: 0, P2: 0, P3: 0, P4: 0 };
    assessedApps.forEach(a => {
      if (a.priorityLevel && priorityDist[a.priorityLevel] !== undefined) {
        priorityDist[a.priorityLevel]++;
      }
    });

    // Distribuição por Cluster (toda a carteira)
    const clusterDist: { [key: number]: number } = { 0: 0, 1: 0, 2: 0 };
    apps.forEach(a => {
      clusterDist[a.clusterId] = (clusterDist[a.clusterId] || 0) + 1;
    });

    return {
      totalApplications: total,
      assessedApplications: assessedCount,
      criticalVulnerabilitiesMean: Math.round(critMean * 10) / 10,
      criticalVulnerabilitiesMedian: critMedian,
      criticalVulnerabilitiesStdDev: Math.round(critStdDev * 10) / 10,
      criticalVulnerabilitiesMax: critMax,
      totalVulnerabilitiesMean: Math.round(totMean * 10) / 10,
      rpiMean: Math.round(rpiMean * 10) / 10,
      rpiMedian: Math.round(rpiMedian * 10) / 10,
      rpiStdDev: Math.round(rpiStdDev * 10) / 10,
      rpiMin: Math.round(rpiMin * 10) / 10,
      rpiMax: Math.round(rpiMax * 10) / 10,
      internetExposedCount: exposedCount,
      internetExposedPercentage: exposedPct,
      auditDeficitDaysMean: Math.round(auditMean),
      highDataSensitivityCount: highSensCount,
      priorityDistribution: priorityDist,
      clusterDistribution: clusterDist
    };
  }

  // Métodos Utilitários Matemáticos
  public calculateMean(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    const sum = numbers.reduce((acc, val) => acc + val, 0);
    return sum / numbers.length;
  }

  public calculateMedian(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    const sorted = [...numbers].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  public calculateStdDev(numbers: number[], mean: number): number {
    if (numbers.length <= 1) return 0;
    const variance = numbers.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / numbers.length;
    return Math.sqrt(variance);
  }

  private euclideanDistance(vecA: number[], vecB: number[]): number {
    let sum = 0;
    for (let i = 0; i < vecA.length; i++) {
      sum += Math.pow(vecA[i] - vecB[i], 2);
    }
    return Math.sqrt(sum);
  }

  private getEmptySummary(): StatisticalSummary {
    return {
      totalApplications: 0,
      assessedApplications: 0,
      criticalVulnerabilitiesMean: 0,
      criticalVulnerabilitiesMedian: 0,
      criticalVulnerabilitiesStdDev: 0,
      criticalVulnerabilitiesMax: 0,
      totalVulnerabilitiesMean: 0,
      rpiMean: 0,
      rpiMedian: 0,
      rpiStdDev: 0,
      rpiMin: 0,
      rpiMax: 0,
      internetExposedCount: 0,
      internetExposedPercentage: 0,
      auditDeficitDaysMean: 0,
      highDataSensitivityCount: 0,
      priorityDistribution: { P1: 0, P2: 0, P3: 0, P4: 0 },
      clusterDistribution: { 0: 0, 1: 0, 2: 0 }
    };
  }
}
