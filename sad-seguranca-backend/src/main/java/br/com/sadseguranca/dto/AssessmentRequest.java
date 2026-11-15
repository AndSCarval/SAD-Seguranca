package br.com.sadseguranca.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AssessmentRequest(
    @NotNull(message = "O ID da aplicação é obrigatório para avaliação de risco")
    UUID applicationId,
    UUID assessedBy
) {}
