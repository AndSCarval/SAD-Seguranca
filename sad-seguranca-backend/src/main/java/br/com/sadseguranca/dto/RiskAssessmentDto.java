package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.PriorityLevel;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record RiskAssessmentDto(
    UUID id,
    UUID applicationId,
    UUID assessedBy,
    UUID methodologyVersionId,
    UUID clusterId,
    BigDecimal rpiScore,
    PriorityLevel priority,
    LocalDateTime createdAt
) {}
