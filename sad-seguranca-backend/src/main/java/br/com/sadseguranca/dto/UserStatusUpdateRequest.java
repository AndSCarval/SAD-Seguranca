package br.com.sadseguranca.dto;

import jakarta.validation.constraints.NotNull;

public record UserStatusUpdateRequest(
    @NotNull(message = "O status ativo/inativo é obrigatório")
    Boolean active
) {}
