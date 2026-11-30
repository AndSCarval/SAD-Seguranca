package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.UserRole;

import java.util.UUID;

public record UserProfileDto(
    UUID id,
    String name,
    String email,
    UserRole role,
    Boolean active
) {}
