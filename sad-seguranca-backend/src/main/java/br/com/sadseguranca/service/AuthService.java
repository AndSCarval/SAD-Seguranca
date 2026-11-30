package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.LoginRequest;
import br.com.sadseguranca.dto.LoginResponse;
import br.com.sadseguranca.dto.RegisterRequest;
import br.com.sadseguranca.dto.UserProfileDto;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.exception.ConflictException;
import br.com.sadseguranca.repository.UserRepository;
import br.com.sadseguranca.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;

@Service
@Transactional(readOnly = true)
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    public AuthService(AuthenticationManager authenticationManager,
                       UserRepository userRepository,
                       JwtService jwtService,
                       PasswordEncoder passwordEncoder) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public UserProfileDto register(RegisterRequest request) {
        String normalizedName = request.name().trim();
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new ConflictException("Já existe um usuário cadastrado com este e-mail.");
        }

        String encodedPassword = passwordEncoder.encode(request.password());
        User user = new User(null, normalizedName, normalizedEmail, encodedPassword, request.role(), true);
        User savedUser = userRepository.save(user);

        log.info("Novo usuário cadastrado com sucesso: id={}, role={}", savedUser.getId(), savedUser.getRole());

        return toUserProfileDto(savedUser);
    }

    public LoginResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
            .orElseThrow(() -> new BadCredentialsException("Credenciais inválidas."));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new DisabledException("Usuário inativo.");
        }

        String token = jwtService.generateToken(user);
        Instant expiresAt = jwtService.extractExpiration(token).toInstant();

        return new LoginResponse(token, expiresAt, toUserProfileDto(user));
    }

    public UserProfileDto getCurrentUserProfile() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
            || !authentication.isAuthenticated()
            || authentication instanceof AnonymousAuthenticationToken
            || authentication.getName() == null
            || authentication.getName().isBlank()) {
            throw new InsufficientAuthenticationException("Usuário não autenticado.");
        }

        String email = authentication.getName().trim();
        User user = userRepository.findByEmailIgnoreCase(email)
            .orElseThrow(() -> new UsernameNotFoundException("Usuário autenticado não encontrado."));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new DisabledException("Usuário inativo.");
        }

        return toUserProfileDto(user);
    }

    private UserProfileDto toUserProfileDto(User user) {
        return new UserProfileDto(
            user.getId(),
            user.getName(),
            user.getEmail(),
            user.getRole(),
            user.getActive()
        );
    }
}
