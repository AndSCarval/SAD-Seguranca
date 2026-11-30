package br.com.sadseguranca.controller;

import br.com.sadseguranca.dto.LoginRequest;
import br.com.sadseguranca.dto.LoginResponse;
import br.com.sadseguranca.dto.RegisterRequest;
import br.com.sadseguranca.dto.UserProfileDto;
import br.com.sadseguranca.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<UserProfileDto> register(@Valid @RequestBody RegisterRequest request) {
        UserProfileDto created = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'AUDITOR', 'SECURITY_OPERATOR')")
    public ResponseEntity<UserProfileDto> me() {
        return ResponseEntity.ok(authService.getCurrentUserProfile());
    }
}
