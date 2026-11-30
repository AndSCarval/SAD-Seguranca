package br.com.sadseguranca.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordConfigTest {

    @Test
    @DisplayName("Deve fornecer PasswordEncoder baseado em BCrypt capaz de codificar e validar senhas")
    void shouldProvideBcryptPasswordEncoder() {
        PasswordConfig config = new PasswordConfig();
        PasswordEncoder encoder = config.passwordEncoder();

        assertThat(encoder).isInstanceOf(BCryptPasswordEncoder.class);

        String hash = encoder.encode("SenhaForte@2026");
        assertThat(hash).startsWith("$2");
        assertThat(encoder.matches("SenhaForte@2026", hash)).isTrue();
        assertThat(encoder.matches("SenhaIncorreta", hash)).isFalse();
    }
}
