package br.com.sadseguranca.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record AssessmentRuleDto(
    UUID id,
    String ruleCode,
    String description,
    String effect,
    LocalDateTime createdAt
) {}
