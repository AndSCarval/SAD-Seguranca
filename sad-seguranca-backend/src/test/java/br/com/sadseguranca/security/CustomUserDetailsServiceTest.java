package br.com.sadseguranca.security;

import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomUserDetailsServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CustomUserDetailsService customUserDetailsService;

    @Test
    @DisplayName("Deve carregar usuário ativo pelo e-mail com authority ROLE_<PERFIL>")
    void shouldLoadActiveUserByEmail() {
        User user = new User(
            UUID.randomUUID(),
            "Mariana Costa",
            "analista.grc@organizacao.com.br",
            "$2a$10$encodedPasswordHash",
            UserRole.RISK_ANALYST,
            true
        );

        when(userRepository.findByEmailIgnoreCase("analista.grc@organizacao.com.br")).thenReturn(Optional.of(user));

        UserDetails details = customUserDetailsService.loadUserByUsername("analista.grc@organizacao.com.br");

        assertThat(details.getUsername()).isEqualTo("analista.grc@organizacao.com.br");
        assertThat(details.getPassword()).isEqualTo("$2a$10$encodedPasswordHash");
        assertThat(details.isEnabled()).isTrue();
        assertThat(details.getAuthorities())
            .extracting("authority")
            .containsExactly("ROLE_RISK_ANALYST");
    }

    @Test
    @DisplayName("Deve carregar usuário inativo como desabilitado (isEnabled = false)")
    void shouldLoadInactiveUserAsDisabled() {
        User inactiveUser = new User(
            UUID.randomUUID(),
            "Usuário Inativo",
            "inativo@organizacao.com.br",
            "$2a$10$encodedPasswordHash",
            UserRole.AUDITOR,
            false
        );

        when(userRepository.findByEmailIgnoreCase("inativo@organizacao.com.br")).thenReturn(Optional.of(inactiveUser));

        UserDetails details = customUserDetailsService.loadUserByUsername("inativo@organizacao.com.br");

        assertThat(details.isEnabled()).isFalse();
    }

    @Test
    @DisplayName("Deve lançar UsernameNotFoundException quando e-mail não existir")
    void shouldThrowExceptionWhenUserNotFound() {
        when(userRepository.findByEmailIgnoreCase("desconhecido@organizacao.com.br")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> customUserDetailsService.loadUserByUsername("desconhecido@organizacao.com.br"))
            .isInstanceOf(UsernameNotFoundException.class)
            .hasMessageContaining("Usuário não encontrado");
    }
}
