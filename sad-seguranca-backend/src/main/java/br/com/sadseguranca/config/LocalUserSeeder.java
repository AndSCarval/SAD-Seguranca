package br.com.sadseguranca.config;

import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Inicializador idempotente de usuários iniciais para os perfis {@code local} e {@code dev}.
 * Lê nome, e-mail e senha exclusivamente de variáveis de ambiente e codifica as senhas com BCrypt.
 */
@Component
@Profile({"local", "dev"})
public class LocalUserSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(LocalUserSeeder.class);

    private static final List<SeedUserSpec> SEED_SPECS = List.of(
            new SeedUserSpec(UserRole.CISO, "SEED_CISO_NAME", "SEED_CISO_EMAIL", "SEED_CISO_PASSWORD"),
            new SeedUserSpec(UserRole.RISK_ANALYST, "SEED_RISK_ANALYST_NAME", "SEED_RISK_ANALYST_EMAIL", "SEED_RISK_ANALYST_PASSWORD"),
            new SeedUserSpec(UserRole.AUDITOR, "SEED_AUDITOR_NAME", "SEED_AUDITOR_EMAIL", "SEED_AUDITOR_PASSWORD"),
            new SeedUserSpec(UserRole.SECURITY_OPERATOR, "SEED_SECURITY_OPERATOR_NAME", "SEED_SECURITY_OPERATOR_EMAIL", "SEED_SECURITY_OPERATOR_PASSWORD")
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    public LocalUserSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder, Environment environment) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.environment = environment;
    }

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Iniciando seed de usuários iniciais para ambiente local/dev.");
        for (SeedUserSpec spec : SEED_SPECS) {
            seedUserIfConfigured(spec);
        }
    }

    private void seedUserIfConfigured(SeedUserSpec spec) {
        String rawName = environment.getProperty(spec.nameEnv());
        String rawEmail = environment.getProperty(spec.emailEnv());
        String rawPassword = environment.getProperty(spec.passwordEnv());

        List<String> missingVars = collectMissingVars(spec, rawName, rawEmail, rawPassword);
        if (!missingVars.isEmpty()) {
            log.warn("Variáveis de ambiente obrigatórias ausentes ou vazias para o perfil {}: {}. Criação ignorada.",
                    spec.role(), String.join(", ", missingVars));
            return;
        }

        String trimmedName = rawName.trim();
        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);

        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            log.info("Usuário inicial para o perfil {} com e-mail {} já existe. Nenhuma alteração aplicada.",
                    spec.role(), normalizedEmail);
            return;
        }

        String encodedPassword = passwordEncoder.encode(rawPassword);
        User user = new User(null, trimmedName, normalizedEmail, encodedPassword, spec.role(), true);
        userRepository.save(user);

        log.info("Usuário inicial criado com sucesso para o perfil {} (e-mail: {}).", spec.role(), normalizedEmail);
    }

    private List<String> collectMissingVars(SeedUserSpec spec, String name, String email, String password) {
        List<String> missing = new ArrayList<>();
        if (!StringUtils.hasText(name)) {
            missing.add(spec.nameEnv());
        }
        if (!StringUtils.hasText(email)) {
            missing.add(spec.emailEnv());
        }
        if (!StringUtils.hasText(password)) {
            missing.add(spec.passwordEnv());
        }
        return missing;
    }

    private record SeedUserSpec(UserRole role, String nameEnv, String emailEnv, String passwordEnv) {
    }
}
