import { Injectable } from '@angular/core';
import { ApplicationRisk, PriorityLevel, TriggeredRule } from '../models/application-risk.model';

@Injectable({
  providedIn: 'root'
})
export class RulesEngineService {

  /**
   * Avalia todas as regras de salvaguarda explícitas para uma aplicação
   */
  public evaluateRules(app: ApplicationRisk): {
    triggeredRules: TriggeredRule[];
    forcedPriority: PriorityLevel | null;
    cappedPriority: PriorityLevel | null;
    bumpPriority: boolean;
  } {
    const triggered: TriggeredRule[] = [];
    let forcedPriority: PriorityLevel | null = null;
    let cappedPriority: PriorityLevel | null = null;
    let bumpPriority = false;

    // Regra R1: Hard Stop Perimetral / LGPD
    // Aplicação exposta à Internet com dados sensíveis e vulnerabilidades críticas
    if (app.internetExposed && app.dataSensitivity === 'RESTRITO_LGPD' && app.criticalVulnerabilities > 0) {
      triggered.push({
        code: 'R1_HARD_STOP_LGPD',
        title: 'Salvaguarda Perimetral LGPD (Hard Stop)',
        description: 'Aplicação com exposição à Internet contendo dados pessoais/restritos e vulnerabilidades críticas ativas.',
        impact: 'Elevação mandatória para P1 - Prioridade Crítica Imediata.',
        severity: 'CRITICAL'
      });
      forcedPriority = 'P1';
    }

    // Regra R2: Drift de Conformidade em Ativos Vitais
    // Sistema vital para o negócio sem auditoria há mais de 180 dias
    if (app.businessCriticality === 'VITAL' && app.daysSinceLastAudit > 180) {
      triggered.push({
        code: 'R2_AUDIT_DRIFT',
        title: 'Alerta de Drift de Conformidade',
        description: `Sistema vital com ${app.daysSinceLastAudit} dias sem auditoria de segurança (limite de 180 dias excedido).`,
        impact: 'Revisão mandatória de controles e elevação preventiva de prioridade.',
        severity: 'WARNING'
      });
      bumpPriority = true;
    }

    // Regra R3: Salvaguarda de Baixo Impacto (Teto de Risco)
    // Sistema isolado na rede interna, dados públicos e poucos usuários
    if (!app.internetExposed && app.dataSensitivity === 'PUBLICO' && app.userCount <= 100) {
      triggered.push({
        code: 'R3_LOW_IMPACT_CAP',
        title: 'Salvaguarda de Eficiência de Alocação',
        description: 'Aplicação interna isolada, dados públicos e base reduzida de usuários.',
        impact: 'Prioridade limitada a P4 (Baixa) para evitar dispersão de verba operacional.',
        severity: 'INFO'
      });
      cappedPriority = 'P4';
    }

    // Regra R4: Dívida Técnica Massiva
    if (app.totalVulnerabilities >= 15) {
      triggered.push({
        code: 'R4_TECH_DEBT',
        title: 'Dívida Técnica Agregada Elevada',
        description: `Acúmulo de ${app.totalVulnerabilities} vulnerabilidades totais na aplicação.`,
        impact: 'Superfície de ataque ampla; necessidade de refatoração ou patch management.',
        severity: 'WARNING'
      });
    }

    return {
      triggeredRules: triggered,
      forcedPriority,
      cappedPriority,
      bumpPriority
    };
  }

  /**
   * Ajusta a prioridade com base nos resultados das regras explícitas
   */
  public applyRuleAdjustments(calculatedPriority: PriorityLevel, ruleEvaluation: {
    forcedPriority: PriorityLevel | null;
    cappedPriority: PriorityLevel | null;
    bumpPriority: boolean;
  }): PriorityLevel {
    // 1. Regra mandatória de Hard Stop sobrepõe tudo
    if (ruleEvaluation.forcedPriority) {
      return ruleEvaluation.forcedPriority;
    }

    let priority = calculatedPriority;

    // 2. Elevação de nível por drift de conformidade
    if (ruleEvaluation.bumpPriority) {
      if (priority === 'P4') priority = 'P3';
      else if (priority === 'P3') priority = 'P2';
      else if (priority === 'P2') priority = 'P1';
    }

    // 3. Teto de prioridade para sistemas isolados (a não ser que haja hard stop)
    if (ruleEvaluation.cappedPriority && priority !== 'P1') {
      priority = ruleEvaluation.cappedPriority;
    }

    return priority;
  }
}
