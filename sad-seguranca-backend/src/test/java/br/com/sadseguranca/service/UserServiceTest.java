package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.UserCreateRequest;
import br.com.sadseguranca.dto.UserResponseDto;
import br.com.sadseguranca.dto.UserStatusUpdateRequest;
import br.com.sadseguranca.dto.UserUpdateRequest;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.exception.BusinessException;
import br.com.sadseguranca.exception.ConflictException;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.repository.UserRepository;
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
import org.springframework.data.domain.Sort;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Spy
    private PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @InjectMocks
    private UserService userService;

    private User cisoUser;
    private User analystUser;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();

        cisoUser = new User(
            UUID.randomUUID(),
            "Dr. Carlos Mendes",
            "ciso@organizacao.com.br",
            "$2a$10$existinghash1",
            UserRole.CISO,
            true
        );
        cisoUser.setCreatedAt(LocalDateTime.now().minusDays(2));

        analystUser = new User(
            UUID.randomUUID(),
            "Mariana Costa",
            "analista@organizacao.com.br",
            "$2a$10$existinghash2",
            UserRole.RISK_ANALYST,
            true
        );
        analystUser.setCreatedAt(LocalDateTime.now().minusDays(1));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Deve listar usuários ordenados e detalhar usuário por ID")
    void shouldListAllAndFindById() {
        when(userRepository.findAll(any(Sort.class))).thenReturn(List.of(analystUser, cisoUser));
        when(userRepository.findById(cisoUser.getId())).thenReturn(Optional.of(cisoUser));

        List<UserResponseDto> list = userService.listAll();
        assertThat(list).hasSize(2);
        assertThat(list.get(0).email()).isEqualTo("analista@organizacao.com.br");
        assertThat(list.get(1).createdAt()).isEqualTo(cisoUser.getCreatedAt());

        UserResponseDto detail = userService.findById(cisoUser.getId());
        assertThat(detail.id()).isEqualTo(cisoUser.getId());
        assertThat(detail.role()).isEqualTo(UserRole.CISO);
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException ao buscar ID inexistente")
    void shouldThrowResourceNotFoundForUnknownId() {
        UUID missingId = UUID.randomUUID();
        when(userRepository.findById(missingId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.findById(missingId))
            .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("Deve criar usuário com senha BCrypt, e-mail normalizado e active=true")
    void shouldCreateUserWithBcryptHash() {
        when(userRepository.findByEmailIgnoreCase("novo.auditor@organizacao.com.br")).thenReturn(Optional.empty());
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            u.setCreatedAt(LocalDateTime.now());
            return u;
        });

        UserCreateRequest request = new UserCreateRequest(
            "  Roberto Silveira  ",
            "  Novo.Auditor@Organizacao.COM.BR ",
            "SenhaForte@2026",
            UserRole.AUDITOR
        );

        UserResponseDto created = userService.create(request);

        assertThat(created.id()).isNotNull();
        assertThat(created.name()).isEqualTo("Roberto Silveira");
        assertThat(created.email()).isEqualTo("novo.auditor@organizacao.com.br");
        assertThat(created.role()).isEqualTo(UserRole.AUDITOR);
        assertThat(created.active()).isTrue();
        assertThat(created.createdAt()).isNotNull();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(captor.capture());
        String savedHash = captor.getValue().getPasswordHash();
        assertThat(savedHash).startsWith("$2");
        assertThat(savedHash).isNotEqualTo("SenhaForte@2026");
        assertThat(passwordEncoder.matches("SenhaForte@2026", savedHash)).isTrue();
    }

    @Test
    @DisplayName("Deve lançar ConflictException ao cadastrar e-mail já existente (case-insensitive)")
    void shouldThrowConflictOnDuplicateEmail() {
        when(userRepository.findByEmailIgnoreCase("ciso@organizacao.com.br")).thenReturn(Optional.of(cisoUser));

        UserCreateRequest duplicate = new UserCreateRequest(
            "Outro Nome",
            "CISO@ORGANIZACAO.COM.BR",
            "SenhaForte@2026",
            UserRole.AUDITOR
        );

        assertThatThrownBy(() -> userService.create(duplicate))
            .isInstanceOf(ConflictException.class);
        verify(userRepository, never()).saveAndFlush(any(User.class));
    }

    @Test
    @DisplayName("Deve atualizar nome e perfil sem alterar e-mail")
    void shouldUpdateNameAndRoleWithoutChangingEmail() {
        when(userRepository.findById(analystUser.getId())).thenReturn(Optional.of(analystUser));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponseDto updated = userService.update(
            analystUser.getId(),
            new UserUpdateRequest("  Mariana Costa Silva  ", UserRole.AUDITOR)
        );

        assertThat(updated.name()).isEqualTo("Mariana Costa Silva");
        assertThat(updated.role()).isEqualTo(UserRole.AUDITOR);
        assertThat(updated.email()).isEqualTo("analista@organizacao.com.br");
    }

    @Test
    @DisplayName("Deve impedir que CISO autenticado inative a própria conta ou remova seu próprio perfil CISO")
    void shouldPreventSelfInactivationAndSelfRoleDemotion() {
        authenticateAs(cisoUser.getEmail());
        when(userRepository.findById(cisoUser.getId())).thenReturn(Optional.of(cisoUser));

        assertThatThrownBy(() -> userService.updateStatus(cisoUser.getId(), new UserStatusUpdateRequest(false)))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("própria conta");

        assertThatThrownBy(() -> userService.update(cisoUser.getId(), new UserUpdateRequest("Dr. Carlos", UserRole.AUDITOR)))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("próprio perfil CISO");

        verify(userRepository, never()).saveAndFlush(any(User.class));
    }

    @Test
    @DisplayName("Deve impedir inativar ou rebaixar o último CISO ativo do sistema")
    void shouldPreventInactivatingOrDemotingLastActiveCiso() {
        authenticateAs("outro.admin@organizacao.com.br");
        when(userRepository.findById(cisoUser.getId())).thenReturn(Optional.of(cisoUser));
        when(userRepository.countByRoleAndActiveTrue(UserRole.CISO)).thenReturn(1L);

        assertThatThrownBy(() -> userService.updateStatus(cisoUser.getId(), new UserStatusUpdateRequest(false)))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("último CISO ativo");

        assertThatThrownBy(() -> userService.update(cisoUser.getId(), new UserUpdateRequest("Dr. Carlos", UserRole.RISK_ANALYST)))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("último CISO ativo");

        verify(userRepository, never()).saveAndFlush(any(User.class));
    }

    @Test
    @DisplayName("Deve permitir inativar e reativar usuário comum")
    void shouldToggleUserStatusSuccessfully() {
        authenticateAs(cisoUser.getEmail());
        when(userRepository.findById(analystUser.getId())).thenReturn(Optional.of(analystUser));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponseDto inactivated = userService.updateStatus(analystUser.getId(), new UserStatusUpdateRequest(false));
        assertThat(inactivated.active()).isFalse();

        UserResponseDto reactivated = userService.updateStatus(analystUser.getId(), new UserStatusUpdateRequest(true));
        assertThat(reactivated.active()).isTrue();
    }

    private void authenticateAs(String email) {
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
            email,
            null,
            List.of(new SimpleGrantedAuthority("ROLE_CISO"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);
    }
}
