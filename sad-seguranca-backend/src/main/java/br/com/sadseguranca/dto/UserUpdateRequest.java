package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UserUpdateRequest(
    @NotBlank(message = "O nome é obrigatório")
    @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres")
    String name,

    @NotNull(message = "O perfil é obrigatório")
    UserRole role
) {
    public UserUpdateRequest {
        name = name != null ? name.trim() : null;
    }
}
