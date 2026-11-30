package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.UserRole;

import java.time.LocalDateTime;
import java.util.UUID;

public record UserResponseDto(
    UUID id,
    String name,
    String email,
    UserRole role,
    Boolean active,
    LocalDateTime createdAt
) {}
