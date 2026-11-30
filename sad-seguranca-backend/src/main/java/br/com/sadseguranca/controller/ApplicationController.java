package br.com.sadseguranca.controller;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.dto.ApplicationRequest;
import br.com.sadseguranca.service.ApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'AUDITOR', 'SECURITY_OPERATOR')")
    public ResponseEntity<List<ApplicationDto>> listActive() {
        return ResponseEntity.ok(applicationService.listActive());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'AUDITOR', 'SECURITY_OPERATOR')")
    public ResponseEntity<ApplicationDto> findById(@PathVariable UUID id) {
        return ResponseEntity.ok(applicationService.findById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'SECURITY_OPERATOR')")
    public ResponseEntity<ApplicationDto> create(@Valid @RequestBody ApplicationRequest request) {
        ApplicationDto created = applicationService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
            .path("/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'SECURITY_OPERATOR')")
    public ResponseEntity<ApplicationDto> update(@PathVariable UUID id,
                                                 @Valid @RequestBody ApplicationRequest request) {
        ApplicationDto updated = applicationService.update(id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('CISO')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        applicationService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
