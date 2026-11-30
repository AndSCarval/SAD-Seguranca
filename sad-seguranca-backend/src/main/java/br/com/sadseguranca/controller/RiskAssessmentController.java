package br.com.sadseguranca.controller;

import br.com.sadseguranca.dto.AssessmentRequest;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.service.RiskAssessmentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/assessments")
public class RiskAssessmentController {

    private final RiskAssessmentService riskAssessmentService;

    public RiskAssessmentController(RiskAssessmentService riskAssessmentService) {
        this.riskAssessmentService = riskAssessmentService;
    }

    /**
     * Avalia uma aplicação ativa identificada pelo applicationId informado na URI.
     */
    @PostMapping("/applications/{applicationId}")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST')")
    public ResponseEntity<RiskAssessmentDto> evaluateByPath(@PathVariable UUID applicationId) {
        RiskAssessmentDto created = riskAssessmentService.evaluateApplication(applicationId);
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
            .path("/api/assessments/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    /**
     * Avalia uma aplicação com payload contendo applicationId e opcionalmente o usuário avaliador.
     */
    @PostMapping
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST')")
    public ResponseEntity<RiskAssessmentDto> evaluateByBody(@Valid @RequestBody AssessmentRequest request) {
        RiskAssessmentDto created = riskAssessmentService.evaluateApplication(request.applicationId(), request.assessedBy());
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
            .path("/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    /**
     * Busca uma avaliação de risco pelo seu ID.
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'AUDITOR')")
    public ResponseEntity<RiskAssessmentDto> findById(@PathVariable UUID id) {
        return ResponseEntity.ok(riskAssessmentService.findById(id));
    }

    /**
     * Retorna o histórico de avaliações de risco de uma aplicação ativa.
     */
    @GetMapping("/applications/{applicationId}")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'AUDITOR')")
    public ResponseEntity<List<RiskAssessmentDto>> getHistoryByApplicationId(@PathVariable UUID applicationId) {
        return ResponseEntity.ok(riskAssessmentService.getHistoryByApplicationId(applicationId));
    }

    /**
     * Retorna a avaliação de risco mais recente de uma aplicação ativa.
     */
    @GetMapping("/applications/{applicationId}/latest")
    @PreAuthorize("hasAnyRole('CISO', 'RISK_ANALYST', 'AUDITOR', 'SECURITY_OPERATOR')")
    public ResponseEntity<RiskAssessmentDto> getLatestByApplicationId(@PathVariable UUID applicationId) {
        return ResponseEntity.ok(riskAssessmentService.getLatestByApplicationId(applicationId));
    }
}
