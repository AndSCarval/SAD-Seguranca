package br.com.sadseguranca.dto;

import br.com.sadseguranca.entity.AssessmentRule;
import br.com.sadseguranca.enums.PriorityLevel;

import java.util.List;

public record RuleEvaluationResult(
    PriorityLevel initialPriority,
    PriorityLevel finalPriority,
    boolean technicalDebtAlert,
    List<AssessmentRule> triggeredRules
) {}
