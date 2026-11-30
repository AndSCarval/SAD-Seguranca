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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<UserResponseDto> listAll() {
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt")
            .and(Sort.by(Sort.Direction.ASC, "name"));
        return userRepository.findAll(sort).stream()
            .map(this::toResponseDto)
            .toList();
    }

    public UserResponseDto findById(UUID id) {
        return toResponseDto(findUserOrThrow(id));
    }

    @Transactional
    public UserResponseDto create(UserCreateRequest request) {
        String normalizedName = request.name().trim();
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new ConflictException("Já existe um usuário cadastrado com este e-mail.");
        }

        String encodedPassword = passwordEncoder.encode(request.password());
        User user = new User(null, normalizedName, normalizedEmail, encodedPassword, request.role(), true);
        User saved = userRepository.saveAndFlush(user);

        log.info("Usuário criado administrativamente: id={}, role={}", saved.getId(), saved.getRole());

        return toResponseDto(saved);
    }

    @Transactional
    public UserResponseDto update(UUID id, UserUpdateRequest request) {
        User target = findUserOrThrow(id);

        if (isCurrentAuthenticatedUser(target) && request.role() != UserRole.CISO) {
            throw new BusinessException("Não é permitido remover o próprio perfil CISO.");
        }

        if (target.getRole() == UserRole.CISO
            && Boolean.TRUE.equals(target.getActive())
            && request.role() != UserRole.CISO
            && userRepository.countByRoleAndActiveTrue(UserRole.CISO) <= 1) {
            throw new BusinessException("Não é permitido alterar o perfil do último CISO ativo do sistema.");
        }

        target.setName(request.name().trim());
        target.setRole(request.role());
        User saved = userRepository.saveAndFlush(target);

        log.info("Usuário atualizado administrativamente: id={}, role={}", saved.getId(), saved.getRole());

        return toResponseDto(saved);
    }

    @Transactional
    public UserResponseDto updateStatus(UUID id, UserStatusUpdateRequest request) {
        User target = findUserOrThrow(id);
        boolean newActive = Boolean.TRUE.equals(request.active());

        if (!newActive) {
            if (isCurrentAuthenticatedUser(target)) {
                throw new BusinessException("Não é permitido inativar a própria conta.");
            }

            if (target.getRole() == UserRole.CISO
                && Boolean.TRUE.equals(target.getActive())
                && userRepository.countByRoleAndActiveTrue(UserRole.CISO) <= 1) {
                throw new BusinessException("Não é permitido inativar o último CISO ativo do sistema.");
            }
        }

        target.setActive(newActive);
        User saved = userRepository.saveAndFlush(target);

        log.info("Status de usuário alterado administrativamente: id={}, active={}", saved.getId(), saved.getActive());

        return toResponseDto(saved);
    }

    private User findUserOrThrow(UUID id) {
        return userRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado para o ID: " + id));
    }

    private boolean isCurrentAuthenticatedUser(User target) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
            || !authentication.isAuthenticated()
            || authentication instanceof AnonymousAuthenticationToken
            || authentication.getName() == null
            || authentication.getName().isBlank()) {
            return false;
        }
        return authentication.getName().trim().equalsIgnoreCase(target.getEmail());
    }

    private UserResponseDto toResponseDto(User user) {
        return new UserResponseDto(
            user.getId(),
            user.getName(),
            user.getEmail(),
            user.getRole(),
            user.getActive(),
            user.getCreatedAt()
        );
    }
}
