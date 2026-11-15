package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.RuleEvaluationResult;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentRule;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.PriorityLevel;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class RiskRuleEngineService {

    /**
     * Aplica o motor de regras de negócio de salvaguarda (R1 a R4) na ordem e precedência definidas:
     * 1. Preserva a prioridade inicial calculada pelo RPI.
     * 2. Aplica R1 (Hard Stop LGPD: força P1).
     * 3. Aplica R2 (Auditoria vencida: eleva prioridade em 1 nível, teto P1).
     * 4. Aplica R3 (Baixo impacto: força P4, exceto se R1 tiver sido acionada).
     * 5. Aplica R4 (Dívida técnica: gera alerta de dívida técnica, sem alterar prioridade).
     */
    public RuleEvaluationResult evaluateRules(Application application, PriorityLevel initialPriority) {
        if (application == null) {
            throw new IllegalArgumentException("Aplicação não pode ser nula para avaliação de regras.");
        }
        if (initialPriority == null) {
            throw new IllegalArgumentException("Prioridade inicial não pode ser nula para avaliação de regras.");
        }

        List<AssessmentRule> triggeredRules = new ArrayList<>();
        PriorityLevel currentPriority = initialPriority;
        boolean r1Triggered = false;
        boolean technicalDebtAlert = false;

        // ---------------------------------------------------------------------
        // 1. Regra R1 – Hard Stop LGPD
        // Condição: internetExposed = true; dataSensitivity = RESTRITO_LGPD; criticalVulnerabilities >= 1
        // Efeito: força a prioridade final para P1.
        // ---------------------------------------------------------------------
        if (Boolean.TRUE.equals(application.getInternetExposed())
            && application.getDataSensitivity() == DataSensitivity.RESTRITO_LGPD
            && application.getCriticalVulnerabilities() != null
            && application.getCriticalVulnerabilities() >= 1) {

            r1Triggered = true;
            currentPriority = PriorityLevel.P1;

            AssessmentRule ruleR1 = new AssessmentRule();
            ruleR1.setRuleCode("R1");
            ruleR1.setDescription(String.format(
                "Hard Stop LGPD: Aplicação exposta à Internet com dados RESTRITO_LGPD e %d vulnerabilidade(s) crítica(s) ativa(s). Prioridade forçada para P1.",
                application.getCriticalVulnerabilities()
            ));
            ruleR1.setEffect("FORCED_P1");
            triggeredRules.add(ruleR1);
        }

        // ---------------------------------------------------------------------
        // 2. Regra R2 – Auditoria vencida
        // Condição: businessCriticality = VITAL; daysSinceLastAudit > 180
        // Efeito: eleva a prioridade em uma faixa: P4 -> P3 -> P2 -> P1. Não ultrapassar P1.
        // ---------------------------------------------------------------------
        if (application.getBusinessCriticality() == BusinessCriticality.VITAL
            && application.getDaysSinceLastAudit() != null
            && application.getDaysSinceLastAudit() > 180) {

            PriorityLevel previousPriority = currentPriority;
            currentPriority = elevatePriority(currentPriority);

            AssessmentRule ruleR2 = new AssessmentRule();
            ruleR2.setRuleCode("R2");
            ruleR2.setDescription(String.format(
                "Auditoria vencida: Aplicação de criticidade VITAL com %d dias sem auditoria formal (> 180 dias). Prioridade elevada de %s para %s.",
                application.getDaysSinceLastAudit(),
                previousPriority,
                currentPriority
            ));
            ruleR2.setEffect("ELEVATED_PRIORITY");
            triggeredRules.add(ruleR2);
        }

        // ---------------------------------------------------------------------
        // 3. Regra R3 – Baixo impacto
        // Condição: internetExposed = false; dataSensitivity = PUBLICO; userCount <= 100
        // Efeito: força a prioridade final para P4, exceto quando R1 tiver sido acionada.
        // ---------------------------------------------------------------------
        if (!Boolean.TRUE.equals(application.getInternetExposed())
            && application.getDataSensitivity() == DataSensitivity.PUBLICO
            && application.getUserCount() != null
            && application.getUserCount() <= 100) {

            if (!r1Triggered) {
                currentPriority = PriorityLevel.P4;

                AssessmentRule ruleR3 = new AssessmentRule();
                ruleR3.setRuleCode("R3");
                ruleR3.setDescription(String.format(
                    "Baixo impacto: Aplicação não exposta à Internet com dados públicos e %d usuário(s) (<= 100). Prioridade limitada ao teto P4.",
                    application.getUserCount()
                ));
                ruleR3.setEffect("FORCED_P4");
                triggeredRules.add(ruleR3);
            }
        }

        // ---------------------------------------------------------------------
        // 4. Regra R4 – Dívida técnica
        // Condição: totalVulnerabilities >= 15
        // Efeito: gera um alerta de dívida técnica, sem alterar a prioridade.
        // ---------------------------------------------------------------------
        if (application.getTotalVulnerabilities() != null && application.getTotalVulnerabilities() >= 15) {
            technicalDebtAlert = true;

            AssessmentRule ruleR4 = new AssessmentRule();
            ruleR4.setRuleCode("R4");
            ruleR4.setDescription(String.format(
                "Dívida técnica: Aplicação possui %d vulnerabilidades totais (>= 15), gerando alerta de ampla superfície de exposição.",
                application.getTotalVulnerabilities()
            ));
            ruleR4.setEffect("TECHNICAL_DEBT_ALERT");
            triggeredRules.add(ruleR4);
        }

        return new RuleEvaluationResult(initialPriority, currentPriority, technicalDebtAlert, triggeredRules);
    }

    /**
     * Eleva a prioridade em uma faixa: P4 -> P3 -> P2 -> P1 (teto P1).
     */
    public PriorityLevel elevatePriority(PriorityLevel current) {
        if (current == null) {
            return PriorityLevel.P1;
        }
        return switch (current) {
            case P4 -> PriorityLevel.P3;
            case P3 -> PriorityLevel.P2;
            case P2, P1 -> PriorityLevel.P1;
        };
    }
}
