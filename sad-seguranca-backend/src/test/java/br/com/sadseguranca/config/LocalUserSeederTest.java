package br.com.sadseguranca.config;

import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith({MockitoExtension.class, OutputCaptureExtension.class})
class LocalUserSeederTest {

    @Mock
    private UserRepository userRepository;

    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
    }

    @Test
    @DisplayName("Deve criar os 4 usuários iniciais com senhas codificadas em BCrypt quando todas as variáveis estiverem definidas")
    void shouldCreateAllFourUsersWithBcryptPasswordsWhenEnvVarsProvided(CapturedOutput output) {
        MockEnvironment env = new MockEnvironment()
                .withProperty("SEED_CISO_NAME", "  CISO Local  ")
                .withProperty("SEED_CISO_EMAIL", "  CISO.Local@Example.Test  ")
                .withProperty("SEED_CISO_PASSWORD", "CisoSecret#Test1")
                .withProperty("SEED_RISK_ANALYST_NAME", "Analista Risco")
                .withProperty("SEED_RISK_ANALYST_EMAIL", "analyst@example.test")
                .withProperty("SEED_RISK_ANALYST_PASSWORD", "AnalystSecret#Test2")
                .withProperty("SEED_AUDITOR_NAME", "Auditor Interno")
                .withProperty("SEED_AUDITOR_EMAIL", "auditor@example.test")
                .withProperty("SEED_AUDITOR_PASSWORD", "AuditorSecret#Test3")
                .withProperty("SEED_SECURITY_OPERATOR_NAME", "Operador Segurança")
                .withProperty("SEED_SECURITY_OPERATOR_EMAIL", "operator@example.test")
                .withProperty("SEED_SECURITY_OPERATOR_PASSWORD", "OperatorSecret#Test4");

        when(userRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        LocalUserSeeder seeder = new LocalUserSeeder(userRepository, passwordEncoder, env);
        seeder.run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(4)).save(captor.capture());

        List<User> savedUsers = captor.getAllValues();
        assertThat(savedUsers).extracting(User::getRole)
                .containsExactlyInAnyOrder(
                        UserRole.CISO,
                        UserRole.RISK_ANALYST,
                        UserRole.AUDITOR,
                        UserRole.SECURITY_OPERATOR
                );

        Map<UserRole, String> expectedRawPasswords = Map.of(
                UserRole.CISO, "CisoSecret#Test1",
                UserRole.RISK_ANALYST, "AnalystSecret#Test2",
                UserRole.AUDITOR, "AuditorSecret#Test3",
                UserRole.SECURITY_OPERATOR, "OperatorSecret#Test4"
        );

        for (User user : savedUsers) {
            String rawPassword = expectedRawPasswords.get(user.getRole());
            assertThat(user.getActive()).isTrue();
            assertThat(user.getPasswordHash()).startsWith("$2");
            assertThat(user.getPasswordHash()).isNotEqualTo(rawPassword);
            assertThat(passwordEncoder.matches(rawPassword, user.getPasswordHash())).isTrue();
            assertThat(output.getOut()).doesNotContain(rawPassword);
            assertThat(output.getOut()).doesNotContain(user.getPasswordHash());
        }

        User cisoUser = savedUsers.stream()
                .filter(u -> u.getRole() == UserRole.CISO)
                .findFirst()
                .orElseThrow();
        assertThat(cisoUser.getName()).isEqualTo("CISO Local");
        assertThat(cisoUser.getEmail()).isEqualTo("ciso.local@example.test");
    }

    @Test
    @DisplayName("Deve ser idempotente e não duplicar nem sobrescrever usuários já existentes")
    void shouldBeIdempotentAndNotDuplicateOrOverwriteExistingUsers() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("SEED_CISO_NAME", "Novo Nome CISO")
                .withProperty("SEED_CISO_EMAIL", "ciso@example.test")
                .withProperty("SEED_CISO_PASSWORD", "NovaSenha#Test1")
                .withProperty("SEED_RISK_ANALYST_NAME", "Analista Risco")
                .withProperty("SEED_RISK_ANALYST_EMAIL", "analyst@example.test")
                .withProperty("SEED_RISK_ANALYST_PASSWORD", "AnalystSecret#Test2")
                .withProperty("SEED_AUDITOR_NAME", "Auditor Interno")
                .withProperty("SEED_AUDITOR_EMAIL", "auditor@example.test")
                .withProperty("SEED_AUDITOR_PASSWORD", "AuditorSecret#Test3")
                .withProperty("SEED_SECURITY_OPERATOR_NAME", "Operador Segurança")
                .withProperty("SEED_SECURITY_OPERATOR_EMAIL", "operator@example.test")
                .withProperty("SEED_SECURITY_OPERATOR_PASSWORD", "OperatorSecret#Test4");

        Map<String, User> store = new HashMap<>();
        User existingCiso = new User(null, "CISO Existente", "ciso@example.test", "$2a$10$existinghashkept", UserRole.CISO, true);
        store.put(existingCiso.getEmail().toLowerCase(Locale.ROOT), existingCiso);

        when(userRepository.findByEmailIgnoreCase(anyString()))
                .thenAnswer(inv -> Optional.ofNullable(store.get(((String) inv.getArgument(0)).toLowerCase(Locale.ROOT))));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            store.put(u.getEmail().toLowerCase(Locale.ROOT), u);
            return u;
        });

        LocalUserSeeder seeder = new LocalUserSeeder(userRepository, passwordEncoder, env);

        seeder.run();
        verify(userRepository, times(3)).save(any(User.class));
        assertThat(store).hasSize(4);
        assertThat(store.get("ciso@example.test").getName()).isEqualTo("CISO Existente");
        assertThat(store.get("ciso@example.test").getPasswordHash()).isEqualTo("$2a$10$existinghashkept");

        seeder.run();
        verify(userRepository, times(3)).save(any(User.class));
        assertThat(store).hasSize(4);
    }

    @Test
    @DisplayName("Deve registrar warning e ignorar perfis com variáveis de ambiente ausentes ou vazias")
    void shouldWarnAndSkipUsersWhenRequiredEnvVarsMissing(CapturedOutput output) {
        MockEnvironment env = new MockEnvironment()
                .withProperty("SEED_CISO_NAME", "CISO Local")
                .withProperty("SEED_CISO_EMAIL", "ciso@example.test")
                .withProperty("SEED_CISO_PASSWORD", "CisoSecret#Test1")
                .withProperty("SEED_RISK_ANALYST_NAME", "Analista Risco")
                .withProperty("SEED_RISK_ANALYST_EMAIL", "analyst@example.test")
                .withProperty("SEED_AUDITOR_NAME", "Auditor Interno")
                .withProperty("SEED_AUDITOR_EMAIL", "   ")
                .withProperty("SEED_AUDITOR_PASSWORD", "AuditorSecret#Test3");

        when(userRepository.findByEmailIgnoreCase("ciso@example.test")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        LocalUserSeeder seeder = new LocalUserSeeder(userRepository, passwordEncoder, env);
        seeder.run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(1)).save(captor.capture());
        assertThat(captor.getValue().getRole()).isEqualTo(UserRole.CISO);

        assertThat(output.getOut())
                .contains("SEED_RISK_ANALYST_PASSWORD")
                .contains("SEED_AUDITOR_EMAIL")
                .contains("SEED_SECURITY_OPERATOR_NAME");
    }

    @Test
    @DisplayName("Não deve criar nenhum usuário quando nenhuma variável de seed estiver configurada")
    void shouldCreateNoUsersWhenEnvironmentIsEmpty() {
        LocalUserSeeder seeder = new LocalUserSeeder(userRepository, passwordEncoder, new MockEnvironment());
        seeder.run();

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Deve registrar o bean apenas nos perfis local e dev e não executá-lo fora deles")
    void shouldRegisterBeanOnlyInLocalAndDevProfiles() {
        ApplicationContextRunner contextRunner = new ApplicationContextRunner()
                .withBean(UserRepository.class, () -> mock(UserRepository.class))
                .withBean(PasswordEncoder.class, BCryptPasswordEncoder::new)
                .withUserConfiguration(LocalUserSeeder.class);

        contextRunner
                .withPropertyValues(
                        "spring.profiles.active=local",
                        "SEED_CISO_NAME=CISO Local",
                        "SEED_CISO_EMAIL=ciso@example.test",
                        "SEED_CISO_PASSWORD=CisoSecret#Test1"
                )
                .run(context -> {
                    assertThat(context).hasSingleBean(LocalUserSeeder.class);
                    UserRepository repo = context.getBean(UserRepository.class);
                    when(repo.findByEmailIgnoreCase("ciso@example.test")).thenReturn(Optional.empty());
                    when(repo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

                    LocalUserSeeder seeder = context.getBean(LocalUserSeeder.class);
                    seeder.run();
                    verify(repo, times(1)).save(any(User.class));
                });

        contextRunner
                .withPropertyValues("spring.profiles.active=dev")
                .run(context -> assertThat(context).hasSingleBean(LocalUserSeeder.class));

        contextRunner
                .run(context -> assertThat(context).doesNotHaveBean(LocalUserSeeder.class));

        contextRunner
                .withPropertyValues("spring.profiles.active=prod")
                .run(context -> assertThat(context).doesNotHaveBean(LocalUserSeeder.class));
    }
}
