package br.com.sadseguranca.security;

import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String TEST_SECRET = "unit-test-secret-key-for-sad-seguranca-jwt-256bits";
    private static final long TEST_EXPIRATION_MS = 3600000L;

    private JwtService jwtService;
    private User activeUser;
    private UserDetails activeUserDetails;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(TEST_SECRET, TEST_EXPIRATION_MS);

        activeUser = new User(
            UUID.randomUUID(),
            "Dr. Carlos Mendes",
            "ciso@organizacao.com.br",
            "$2a$10$hashPlaceholderForTestsOnly123456789012345678901234",
            UserRole.CISO,
            true
        );

        activeUserDetails = org.springframework.security.core.userdetails.User.builder()
            .username(activeUser.getEmail())
            .password(activeUser.getPasswordHash())
            .authorities(new SimpleGrantedAuthority("ROLE_" + activeUser.getRole().name()))
            .build();
    }

    @Test
    @DisplayName("Deve gerar token JWT válido contendo userId, email, name e role")
    void shouldGenerateTokenWithExpectedClaims() {
        String token = jwtService.generateToken(activeUser);

        assertThat(token).isNotBlank();
        assertThat(jwtService.extractEmail(token)).isEqualTo("ciso@organizacao.com.br");
        assertThat(jwtService.extractUserId(token)).isEqualTo(activeUser.getId());
        assertThat(jwtService.extractName(token)).isEqualTo("Dr. Carlos Mendes");
        assertThat(jwtService.extractRole(token)).isEqualTo("CISO");
        assertThat(jwtService.extractExpiration(token)).isAfter(new Date());
        assertThat(jwtService.isTokenValid(token)).isTrue();
        assertThat(jwtService.isTokenValid(token, activeUserDetails)).isTrue();
    }

    @Test
    @DisplayName("Deve rejeitar token quando usuário estiver desabilitado ou e-mail divergir")
    void shouldRejectTokenForDisabledOrDifferentUser() {
        String token = jwtService.generateToken(activeUser);

        UserDetails disabledUser = org.springframework.security.core.userdetails.User.builder()
            .username(activeUser.getEmail())
            .password(activeUser.getPasswordHash())
            .authorities(new SimpleGrantedAuthority("ROLE_CISO"))
            .disabled(true)
            .build();

        UserDetails anotherUser = org.springframework.security.core.userdetails.User.builder()
            .username("outro@organizacao.com.br")
            .password(activeUser.getPasswordHash())
            .authorities(new SimpleGrantedAuthority("ROLE_AUDITOR"))
            .build();

        assertThat(jwtService.isTokenValid(token, disabledUser)).isFalse();
        assertThat(jwtService.isTokenValid(token, anotherUser)).isFalse();
    }

    @Test
    @DisplayName("Deve rejeitar token expirado ou adulterado")
    void shouldRejectExpiredOrTamperedToken() {
        SecretKey key = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
        String expiredToken = Jwts.builder()
            .subject(activeUser.getEmail())
            .claim("userId", activeUser.getId().toString())
            .claim("email", activeUser.getEmail())
            .claim("name", activeUser.getName())
            .claim("role", activeUser.getRole().name())
            .issuedAt(new Date(System.currentTimeMillis() - 10_000))
            .expiration(new Date(System.currentTimeMillis() - 1_000))
            .signWith(key)
            .compact();

        String validToken = jwtService.generateToken(activeUser);
        String tamperedToken = validToken.substring(0, validToken.length() - 4) + "abcd";

        assertThat(jwtService.isTokenValid(expiredToken)).isFalse();
        assertThat(jwtService.isTokenValid(expiredToken, activeUserDetails)).isFalse();
        assertThat(jwtService.isTokenValid(tamperedToken)).isFalse();
        assertThat(jwtService.isTokenValid(tamperedToken, activeUserDetails)).isFalse();
    }

    @Test
    @DisplayName("Deve validar chave mínima e parâmetros na inicialização do JwtService")
    void shouldValidateConstructorConfiguration() {
        assertThatThrownBy(() -> new JwtService("chave-curta", 3600000L))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new JwtService(TEST_SECRET, 0L))
            .isInstanceOf(IllegalArgumentException.class);
    }
}
