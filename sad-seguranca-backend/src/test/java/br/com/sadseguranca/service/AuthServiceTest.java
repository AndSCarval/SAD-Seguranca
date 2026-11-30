package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.LoginRequest;
import br.com.sadseguranca.dto.LoginResponse;
import br.com.sadseguranca.dto.RegisterRequest;
import br.com.sadseguranca.dto.UserProfileDto;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.exception.ConflictException;
import br.com.sadseguranca.repository.UserRepository;
import br.com.sadseguranca.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    @Spy
    private PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @InjectMocks
    private AuthService authService;

    private User activeUser;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        activeUser = new User(
            UUID.randomUUID(),
            "Dr. Carlos Mendes",
            "ciso@organizacao.com.br",
            "$2a$10$hashPlaceholder",
            UserRole.CISO,
            true
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Deve autenticar usuário ativo normalizando e-mail e retornar token e perfil")
    void shouldLoginActiveUserSuccessfully() {
        LoginRequest request = new LoginRequest("  CISO@Organizacao.COM.BR ", "Senha@123");
        Authentication auth = mock(Authentication.class);
        Date expiration = new Date(System.currentTimeMillis() + 3_600_000L);

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(auth);
        when(userRepository.findByEmailIgnoreCase("ciso@organizacao.com.br")).thenReturn(Optional.of(activeUser));
        when(jwtService.generateToken(activeUser)).thenReturn("jwt.token.gerado");
        when(jwtService.extractExpiration("jwt.token.gerado")).thenReturn(expiration);

        LoginResponse response = authService.login(request);

        assertThat(response.token()).isEqualTo("jwt.token.gerado");
        assertThat(response.expiresAt()).isEqualTo(expiration.toInstant());
        assertThat(response.user().id()).isEqualTo(activeUser.getId());
        assertThat(response.user().email()).isEqualTo("ciso@organizacao.com.br");
        assertThat(response.user().role()).isEqualTo(UserRole.CISO);
        assertThat(response.user().active()).isTrue();
    }

    @Test
    @DisplayName("Deve propagar BadCredentialsException quando senha for incorreta ou usuário inexistente")
    void shouldThrowBadCredentialsOnInvalidLogin() {
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
            .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(new LoginRequest("ciso@organizacao.com.br", "errada")))
            .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    @DisplayName("Deve rejeitar usuário inativo com DisabledException")
    void shouldThrowDisabledExceptionWhenUserIsInactive() {
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
            .thenThrow(new DisabledException("User is disabled"));

        assertThatThrownBy(() -> authService.login(new LoginRequest("inativo@organizacao.com.br", "Senha@123")))
            .isInstanceOf(DisabledException.class);
    }

    @Test
    @DisplayName("Deve retornar perfil do usuário autenticado a partir do SecurityContextHolder")
    void shouldReturnCurrentUserProfileFromSecurityContext() {
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
            "ciso@organizacao.com.br",
            null,
            List.of(new SimpleGrantedAuthority("ROLE_CISO"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);

        when(userRepository.findByEmailIgnoreCase("ciso@organizacao.com.br")).thenReturn(Optional.of(activeUser));

        UserProfileDto profile = authService.getCurrentUserProfile();

        assertThat(profile.id()).isEqualTo(activeUser.getId());
        assertThat(profile.name()).isEqualTo("Dr. Carlos Mendes");
        assertThat(profile.email()).isEqualTo("ciso@organizacao.com.br");
        assertThat(profile.role()).isEqualTo(UserRole.CISO);
        assertThat(profile.active()).isTrue();
    }

    @Test
    @DisplayName("Deve lançar InsufficientAuthenticationException quando SecurityContext estiver vazio")
    void shouldThrowWhenSecurityContextIsUnauthenticated() {
        assertThatThrownBy(() -> authService.getCurrentUserProfile())
            .isInstanceOf(InsufficientAuthenticationException.class);
    }

    @Test
    @DisplayName("Deve cadastrar usuários para os quatro perfis armazenando senha com BCrypt")
    void shouldRegisterUsersForAllFourRolesWithBcryptHash() {
        when(userRepository.findByEmailIgnoreCase(any())).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User user = inv.getArgument(0);
            user.setId(UUID.randomUUID());
            return user;
        });

        for (UserRole role : UserRole.values()) {
            String rawEmail = "  Usuario." + role.name() + "@Organizacao.COM.BR  ";
            String rawPassword = "SenhaSegura@" + role.name();
            RegisterRequest request = new RegisterRequest("  Usuário " + role.name() + "  ", rawEmail, rawPassword, role);

            UserProfileDto result = authService.register(request);

            assertThat(result.id()).isNotNull();
            assertThat(result.name()).isEqualTo("Usuário " + role.name());
            assertThat(result.email()).isEqualTo("usuario." + role.name().toLowerCase() + "@organizacao.com.br");
            assertThat(result.role()).isEqualTo(role);
            assertThat(result.active()).isTrue();
        }

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, org.mockito.Mockito.times(UserRole.values().length)).save(captor.capture());

        List<User> savedUsers = captor.getAllValues();
        for (int i = 0; i < UserRole.values().length; i++) {
            UserRole role = UserRole.values()[i];
            User saved = savedUsers.get(i);
            String rawPassword = "SenhaSegura@" + role.name();
            assertThat(saved.getPasswordHash()).startsWith("$2");
            assertThat(saved.getPasswordHash()).isNotEqualTo(rawPassword);
            assertThat(passwordEncoder.matches(rawPassword, saved.getPasswordHash())).isTrue();
        }
    }

    @Test
    @DisplayName("Deve lançar ConflictException quando e-mail já existir (case-insensitive) sem salvar")
    void shouldThrowConflictExceptionWhenEmailAlreadyExistsIgnoringCase() {
        when(userRepository.findByEmailIgnoreCase("ciso@organizacao.com.br")).thenReturn(Optional.of(activeUser));

        RegisterRequest duplicateRequest = new RegisterRequest(
            "Outro Usuário",
            "  CISO@Organizacao.COM.BR ",
            "SenhaSegura@2026",
            UserRole.AUDITOR
        );

        assertThatThrownBy(() -> authService.register(duplicateRequest))
            .isInstanceOf(ConflictException.class)
            .hasMessageContaining("Já existe um usuário cadastrado");

        verify(userRepository, never()).save(any(User.class));
    }
}
