package br.com.sadseguranca.dto;

import java.math.BigDecimal;

public record AssessmentCriterionDto(
    String indicatorCode,
    String observedValue,
    BigDecimal normalizedValue,
    BigDecimal weight,
    BigDecimal contributionPoints
) {
}
