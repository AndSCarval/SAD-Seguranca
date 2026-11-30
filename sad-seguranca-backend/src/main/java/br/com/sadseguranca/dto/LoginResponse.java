package br.com.sadseguranca.dto;

import java.time.Instant;

public record LoginResponse(
    String token,
    Instant expiresAt,
    UserProfileDto user
) {}
