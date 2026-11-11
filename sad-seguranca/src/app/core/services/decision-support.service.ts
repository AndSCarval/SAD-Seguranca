import { Injectable } from '@angular/core';
import { ApplicationRisk, CriteriaWeights, PriorityLevel } from '../models/application-risk.model';
import { AnalyticsEngineService } from './analytics-engine.service';
import { RulesEngineService } from './rules-engine.service';

@Injectable({
  providedIn: 'root'
})
export class DecisionSupportService {

  // Matriz de Pesos padrão alinhada ao modelo conceitual
  public readonly defaultWeights: CriteriaWeights = {
    criticalVulnerabilities: 0.25,
    businessCriticality: 0.20,
    dataSensitivity: 0.15,
    internetExposed: 0.10,
    totalVulnerabilities: 0.10,
    incidentHistory: 0.10,
    daysSinceLastAudit: 0.05,
    userCount: 0.05
  };

  constructor(
    private analyticsEngine: AnalyticsEngineService,
    private rulesEngine: RulesEngineService
  ) {}

  /**
   * Executa a síntese completa de decisão para uma aplicação:
   * Calcula RPI -> Consulta Regras -> Atribui Cluster -> Gera Ações Recomendadas
   */
  public evaluateApplication(
    app: ApplicationRisk,
    centroids?: number[][],
    weights: CriteriaWeights = this.defaultWeights
  ): ApplicationRisk {
    // 1. Cálculo quantitativo do RPI (0 a 100)
    const rpiScore = this.calculateRpiScore(app, weights);

    // 2. Classificação quantitativa preliminar por faixas
    const preliminaryPriority = this.determinePriorityFromScore(rpiScore);

    // 3. Avaliação de regras explícitas (Guardrails)
    const ruleEvaluation = this.rulesEngine.evaluateRules(app);
    const finalPriority = this.rulesEngine.applyRuleAdjustments(preliminaryPriority, ruleEvaluation);

    // 4. Cluster K-Means
    let clusterId = app.clusterId;
    if (centroids && centroids.length > 0) {
      clusterId = this.analyticsEngine.assignSingleApplicationToCluster(app, centroids);
    }

    const clusterNames = [
      'Perfil Perimetral Crítico',
      'Perfil Governança & LGPD',
      'Perfil Operacional Estável'
    ];
    const clusterColors = ['#ef4444', '#f59e0b', '#10b981'];

    // 5. Explicabilidade e Recomendações
    const keyFactors = this.extractKeyFactors(app, ruleEvaluation.triggeredRules);
    const recommendedActions = this.generateRecommendedActions(app, finalPriority, ruleEvaluation.triggeredRules);

    return {
      ...app,
      rpiScore: Math.round(rpiScore * 10) / 10,
      priorityLevel: finalPriority,
      priorityLabel: this.getPriorityLabel(finalPriority),
      clusterId,
      clusterName: clusterNames[clusterId] || 'Cluster Desconhecido',
      clusterColor: clusterColors[clusterId] || '#64748b',
      triggeredRules: ruleEvaluation.triggeredRules,
      keyFactors,
      recommendedActions
    };
  }

  /**
   * Cálculo determinístico do Risk Priority Index (RPI) via Soma Ponderada Normalizada
   */
  public calculateRpiScore(app: ApplicationRisk, weights: CriteriaWeights): number {
    const vCritNorm = Math.min(app.criticalVulnerabilities / 5, 1.0);
    const vTotNorm = Math.min(app.totalVulnerabilities / 25, 1.0);
    const cNegNorm = this.analyticsEngine.mapBusinessCriticality(app.businessCriticality);
    const sDatNorm = this.analyticsEngine.mapDataSensitivity(app.dataSensitivity);
    const eNetNorm = app.internetExposed ? 1.0 : 0.0;
    const hIncNorm = Math.min(app.incidentHistory / 4, 1.0);
    const dAudNorm = Math.min(app.daysSinceLastAudit / 365, 1.0);
    const qUsrNorm = this.normalizeUserCount(app.userCount);

    const score = (
      vCritNorm * weights.criticalVulnerabilities +
      cNegNorm * weights.businessCriticality +
      sDatNorm * weights.dataSensitivity +
      eNetNorm * weights.internetExposed +
      vTotNorm * weights.totalVulnerabilities +
      hIncNorm * weights.incidentHistory +
      dAudNorm * weights.daysSinceLastAudit +
      qUsrNorm * weights.userCount
    ) * 100;

    return Math.min(Math.max(score, 0), 100);
  }

  public determinePriorityFromScore(score: number): PriorityLevel {
    if (score >= 75) return 'P1';
    if (score >= 55) return 'P2';
    if (score >= 35) return 'P3';
    return 'P4';
  }

  public getPriorityLabel(priority: PriorityLevel): string {
    switch (priority) {
      case 'P1': return 'P1 - Crítica (Imediata)';
      case 'P2': return 'P2 - Alta (Ciclo Atual)';
      case 'P3': return 'P3 - Média (Backlog)';
      case 'P4': return 'P4 - Baixa (Monitoramento)';
      default: return priority;
    }
  }

  private normalizeUserCount(users: number): number {
    if (users >= 50000) return 1.0;
    if (users >= 10000) return 0.75;
    if (users >= 1000) return 0.5;
    if (users >= 100) return 0.25;
    return 0.1;
  }

  private extractKeyFactors(app: ApplicationRisk, rules: any[]): string[] {
    const factors: string[] = [];

    if (app.criticalVulnerabilities > 0) {
      factors.push(`${app.criticalVulnerabilities} vulnerabilidades críticas ativas (CVSS ≥ 9.0)`);
    }
    if (app.internetExposed) {
      factors.push('Acesso público via Internet sem perímetro restrito');
    }
    if (app.dataSensitivity === 'RESTRITO_LGPD') {
      factors.push('Custódia de dados regulamentados sujeitos a sanções LGPD');
    } else if (app.dataSensitivity === 'CONFIDENCIAL') {
      factors.push('Armazenamento de dados confidenciais de negócio/financeiros');
    }
    if (app.businessCriticality === 'VITAL') {
      factors.push('Ativo vital: indisponibilidade paralisa operações centrais');
    }
    if (app.daysSinceLastAudit > 180) {
      factors.push(`Defasagem de postura: ${app.daysSinceLastAudit} dias sem auditoria formal`);
    }
    if (app.incidentHistory > 0) {
      factors.push(`${app.incidentHistory} incidente(s) de segurança registrados no último ano`);
    }

    if (factors.length === 0) {
      factors.push('Postura de segurança controlada e sem vetores críticos imediatos');
    }

    return factors;
  }

  private generateRecommendedActions(app: ApplicationRisk, priority: PriorityLevel, rules: any[]): string[] {
    const actions: string[] = [];

    if (priority === 'P1') {
      actions.push('Criar War Room e despachar time de resposta para remediação das vulnerabilidades críticas em até 48h.');
      if (app.internetExposed) {
        actions.push('Ativar regras temporárias no WAF para bloqueio de exploits conhecidos enquanto os patches são aplicados.');
      }
    } else if (priority === 'P2') {
      actions.push('Alocar correções de segurança na sprint de desenvolvimento corrente.');
      if (app.daysSinceLastAudit > 180) {
        actions.push('Agendar varredura dinâmica (DAST) e auditoria de conformidade em até 15 dias.');
      }
    } else if (priority === 'P3') {
      actions.push('Priorizar itens no backlog técnico e manter monitoramento em logs do SIEM.');
      if (app.totalVulnerabilities > 10) {
        actions.push('Planejar refatoração preventiva de bibliotecas desatualizadas.');
      }
    } else {
      actions.push('Manter aplicação em regime de monitoramento contínuo passivo.');
      actions.push('Não alocar recursos emergenciais, aceitando formalmente a postura residual de baixo risco.');
    }

    return actions;
  }
}
