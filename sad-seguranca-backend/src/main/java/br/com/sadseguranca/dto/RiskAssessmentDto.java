package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.PriorityLevel;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record RiskAssessmentDto(
    UUID id,
    UUID applicationId,
    UUID assessedBy,
    UUID methodologyVersionId,
    UUID clusterId,
    BigDecimal rpiScore,
    PriorityLevel initialPriority,
    PriorityLevel priority,
    Boolean technicalDebtAlert,
    List<AssessmentRuleDto> triggeredRules,
    List<AssessmentCriterionDto> criteriaBreakdown,
    LocalDateTime createdAt
) {
    /**
     * Construtor de compatibilidade para chamadas sem detalhamento de critérios.
     */
    public RiskAssessmentDto(
        UUID id,
        UUID applicationId,
        UUID assessedBy,
        UUID methodologyVersionId,
        UUID clusterId,
        BigDecimal rpiScore,
        PriorityLevel initialPriority,
        PriorityLevel priority,
        Boolean technicalDebtAlert,
        List<AssessmentRuleDto> triggeredRules,
        LocalDateTime createdAt
    ) {
        this(
            id,
            applicationId,
            assessedBy,
            methodologyVersionId,
            clusterId,
            rpiScore,
            initialPriority,
            priority,
            technicalDebtAlert,
            triggeredRules,
            List.of(),
            createdAt
        );
    }

    /**
     * Construtor de compatibilidade para chamadas que informam apenas os parâmetros básicos.
     */
    public RiskAssessmentDto(
        UUID id,
        UUID applicationId,
        UUID assessedBy,
        UUID methodologyVersionId,
        UUID clusterId,
        BigDecimal rpiScore,
        PriorityLevel priority,
        LocalDateTime createdAt
    ) {
        this(
            id,
            applicationId,
            assessedBy,
            methodologyVersionId,
            clusterId,
            rpiScore,
            priority,
            priority,
            false,
            List.of(),
            List.of(),
            createdAt
        );
    }
}
