package br.com.sadseguranca.mapper;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.dto.AssessmentRuleDto;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.entity.AssessmentRule;
import br.com.sadseguranca.entity.RiskAssessment;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class RiskAssessmentMapper {

    public RiskAssessmentDto toDto(RiskAssessment entity) {
        return toDto(entity, List.of());
    }

    public RiskAssessmentDto toDto(RiskAssessment entity, List<AssessmentCriterionDto> criteriaBreakdown) {
        if (entity == null) {
            return null;
        }

        List<AssessmentRuleDto> ruleDtos = entity.getRules() != null
            ? entity.getRules().stream()
                .map(this::toRuleDto)
                .toList()
            : List.of();

        List<AssessmentCriterionDto> breakdown = criteriaBreakdown != null
            ? criteriaBreakdown
            : List.of();

        return new RiskAssessmentDto(
            entity.getId(),
            entity.getApplication() != null ? entity.getApplication().getId() : null,
            entity.getAssessedBy() != null ? entity.getAssessedBy().getId() : null,
            entity.getMethodologyVersion() != null ? entity.getMethodologyVersion().getId() : null,
            entity.getCluster() != null ? entity.getCluster().getId() : null,
            entity.getRpiScore(),
            entity.getInitialPriority() != null ? entity.getInitialPriority() : entity.getPriority(),
            entity.getPriority(),
            Boolean.TRUE.equals(entity.getTechnicalDebtAlert()),
            ruleDtos,
            breakdown,
            entity.getCreatedAt()
        );
    }

    public AssessmentRuleDto toRuleDto(AssessmentRule rule) {
        if (rule == null) {
            return null;
        }
        return new AssessmentRuleDto(
            rule.getId(),
            rule.getRuleCode(),
            rule.getDescription(),
            rule.getEffect(),
            rule.getCreatedAt()
        );
    }
}
