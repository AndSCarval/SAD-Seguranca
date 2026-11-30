package br.com.sadseguranca.controller;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.dto.AssessmentRequest;
import br.com.sadseguranca.dto.AssessmentRuleDto;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.enums.PriorityLevel;
import br.com.sadseguranca.exception.GlobalExceptionHandler;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.security.CustomUserDetailsService;
import br.com.sadseguranca.security.JwtService;
import br.com.sadseguranca.service.RiskAssessmentService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(RiskAssessmentController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class RiskAssessmentControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private RiskAssessmentService riskAssessmentService;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private CustomUserDetailsService customUserDetailsService;

    @Test
    @DisplayName("POST /api/assessments/applications/{applicationId} deve retornar 201 CREATED com header Location")
    void shouldEvaluateApplicationByPathSuccessfully() throws Exception {
        UUID applicationId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId, applicationId, null, methodologyId, null,
            new BigDecimal("68.5"), PriorityLevel.P2, LocalDateTime.now()
        );

        when(riskAssessmentService.evaluateApplication(applicationId)).thenReturn(dto);

        mockMvc.perform(post("/api/assessments/applications/{applicationId}", applicationId))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/assessments/" + assessmentId)))
            .andExpect(jsonPath("$.id", is(assessmentId.toString())))
            .andExpect(jsonPath("$.applicationId", is(applicationId.toString())))
            .andExpect(jsonPath("$.rpiScore", is(68.5)))
            .andExpect(jsonPath("$.priority", is("P2")));
    }

    @Test
    @DisplayName("POST /api/assessments/applications/{applicationId} deve retornar 404 NOT FOUND para aplicação inexistente ou inativa")
    void shouldReturnNotFoundWhenApplicationDoesNotExist() throws Exception {
        UUID applicationId = UUID.randomUUID();
        when(riskAssessmentService.evaluateApplication(applicationId))
            .thenThrow(new ResourceNotFoundException("Aplicação não encontrada ou inativa para o ID: " + applicationId));

        mockMvc.perform(post("/api/assessments/applications/{applicationId}", applicationId))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status", is(404)))
            .andExpect(jsonPath("$.message", containsString("Aplicação não encontrada ou inativa")));
    }

    @Test
    @DisplayName("POST /api/assessments com body deve retornar 201 CREATED")
    void shouldEvaluateApplicationByBodySuccessfully() throws Exception {
        UUID applicationId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        AssessmentRequest request = new AssessmentRequest(applicationId, userId);
        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId, applicationId, userId, methodologyId, null,
            new BigDecimal("78.0"), PriorityLevel.P1, LocalDateTime.now()
        );

        when(riskAssessmentService.evaluateApplication(applicationId, userId)).thenReturn(dto);

        mockMvc.perform(post("/api/assessments")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/assessments/" + assessmentId)))
            .andExpect(jsonPath("$.id", is(assessmentId.toString())))
            .andExpect(jsonPath("$.priority", is("P1")));
    }

    @Test
    @DisplayName("GET /api/assessments/{id} deve retornar 200 OK com a avaliação encontrada")
    void shouldReturnAssessmentById() throws Exception {
        UUID assessmentId = UUID.randomUUID();
        UUID applicationId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId, applicationId, null, methodologyId, null,
            new BigDecimal("42.0"), PriorityLevel.P3, LocalDateTime.now()
        );

        when(riskAssessmentService.findById(assessmentId)).thenReturn(dto);

        mockMvc.perform(get("/api/assessments/{id}", assessmentId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(assessmentId.toString())))
            .andExpect(jsonPath("$.rpiScore", is(42.0)))
            .andExpect(jsonPath("$.priority", is("P3")));
    }

    @Test
    @DisplayName("GET /api/assessments/{id} deve retornar 404 NOT FOUND se a avaliação não existir")
    void shouldReturnNotFoundWhenAssessmentDoesNotExist() throws Exception {
        UUID assessmentId = UUID.randomUUID();
        when(riskAssessmentService.findById(assessmentId))
            .thenThrow(new ResourceNotFoundException("Avaliação de risco não encontrada para o ID: " + assessmentId));

        mockMvc.perform(get("/api/assessments/{id}", assessmentId))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status", is(404)));
    }

    @Test
    @DisplayName("GET /api/assessments/applications/{applicationId} deve retornar histórico de avaliações")
    void shouldReturnAssessmentHistoryForApplication() throws Exception {
        UUID applicationId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId, applicationId, null, methodologyId, null,
            new BigDecimal("50.0"), PriorityLevel.P3, LocalDateTime.now()
        );

        when(riskAssessmentService.getHistoryByApplicationId(applicationId)).thenReturn(List.of(dto));

        mockMvc.perform(get("/api/assessments/applications/{applicationId}", applicationId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id", is(assessmentId.toString())));
    }

    @Test
    @DisplayName("GET /api/assessments/applications/{applicationId}/latest deve retornar avaliação mais recente")
    void shouldReturnLatestAssessmentForApplication() throws Exception {
        UUID applicationId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId, applicationId, null, methodologyId, null,
            new BigDecimal("82.0"), PriorityLevel.P1, LocalDateTime.now()
        );

        when(riskAssessmentService.getLatestByApplicationId(applicationId)).thenReturn(dto);

        mockMvc.perform(get("/api/assessments/applications/{applicationId}/latest", applicationId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(assessmentId.toString())))
            .andExpect(jsonPath("$.rpiScore", is(82.0)))
            .andExpect(jsonPath("$.priority", is("P1")));
    }

    @Test
    @DisplayName("GET /api/assessments/{id} deve expor initialPriority, priority, technicalDebtAlert e triggeredRules")
    void shouldExposeRuleFieldsAndExplainabilityInJson() throws Exception {
        UUID assessmentId = UUID.randomUUID();
        UUID applicationId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        AssessmentRuleDto ruleR1 = new AssessmentRuleDto(
            UUID.randomUUID(),
            "R1",
            "Hard Stop LGPD: Aplicação exposta com dados restritos e vulnerabilidades críticas.",
            "FORCED_P1",
            LocalDateTime.now()
        );
        AssessmentRuleDto ruleR4 = new AssessmentRuleDto(
            UUID.randomUUID(),
            "R4",
            "Dívida técnica: total de vulnerabilidades >= 15.",
            "TECHNICAL_DEBT_ALERT",
            LocalDateTime.now()
        );

        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId,
            applicationId,
            null,
            methodologyId,
            null,
            new BigDecimal("50.0"),
            PriorityLevel.P3,
            PriorityLevel.P1,
            true,
            List.of(ruleR1, ruleR4),
            LocalDateTime.now()
        );

        when(riskAssessmentService.findById(assessmentId)).thenReturn(dto);

        mockMvc.perform(get("/api/assessments/{id}", assessmentId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(assessmentId.toString())))
            .andExpect(jsonPath("$.rpiScore", is(50.0)))
            .andExpect(jsonPath("$.initialPriority", is("P3")))
            .andExpect(jsonPath("$.priority", is("P1")))
            .andExpect(jsonPath("$.technicalDebtAlert", is(true)))
            .andExpect(jsonPath("$.triggeredRules", hasSize(2)))
            .andExpect(jsonPath("$.triggeredRules[0].ruleCode", is("R1")))
            .andExpect(jsonPath("$.triggeredRules[0].effect", is("FORCED_P1")))
            .andExpect(jsonPath("$.triggeredRules[1].ruleCode", is("R4")))
            .andExpect(jsonPath("$.triggeredRules[1].effect", is("TECHNICAL_DEBT_ALERT")));
    }

    @Test
    @DisplayName("GET /api/assessments/{id} deve expor criteriaBreakdown com os campos oficiais de cada critério")
    void shouldExposeCriteriaBreakdownInJson() throws Exception {
        UUID assessmentId = UUID.randomUUID();
        UUID applicationId = UUID.randomUUID();
        UUID methodologyId = UUID.randomUUID();

        List<AssessmentCriterionDto> breakdown = List.of(
            new AssessmentCriterionDto("critical_vulnerabilities", "2", new BigDecimal("0.400000"), new BigDecimal("0.2500"), new BigDecimal("10.0000")),
            new AssessmentCriterionDto("business_criticality", "ALTA", new BigDecimal("0.75"), new BigDecimal("0.2000"), new BigDecimal("15.0000")),
            new AssessmentCriterionDto("data_sensitivity", "CONFIDENCIAL", new BigDecimal("0.75"), new BigDecimal("0.1500"), new BigDecimal("11.2500")),
            new AssessmentCriterionDto("internet_exposure", "true", new BigDecimal("1"), new BigDecimal("0.1000"), new BigDecimal("10.0000")),
            new AssessmentCriterionDto("total_vulnerabilities", "10", new BigDecimal("0.400000"), new BigDecimal("0.1000"), new BigDecimal("4.0000")),
            new AssessmentCriterionDto("incident_history", "1", new BigDecimal("0.250000"), new BigDecimal("0.1000"), new BigDecimal("2.5000")),
            new AssessmentCriterionDto("days_since_last_audit", "73", new BigDecimal("0.200000"), new BigDecimal("0.0500"), new BigDecimal("1.0000")),
            new AssessmentCriterionDto("user_count", "1000", new BigDecimal("0.5"), new BigDecimal("0.0500"), new BigDecimal("2.5000"))
        );

        RiskAssessmentDto dto = new RiskAssessmentDto(
            assessmentId,
            applicationId,
            null,
            methodologyId,
            null,
            new BigDecimal("56.3"),
            PriorityLevel.P2,
            PriorityLevel.P2,
            false,
            List.of(),
            breakdown,
            LocalDateTime.now()
        );

        when(riskAssessmentService.findById(assessmentId)).thenReturn(dto);

        mockMvc.perform(get("/api/assessments/{id}", assessmentId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.criteriaBreakdown", hasSize(8)))
            .andExpect(jsonPath("$.criteriaBreakdown[0].indicatorCode", is("critical_vulnerabilities")))
            .andExpect(jsonPath("$.criteriaBreakdown[0].observedValue", is("2")))
            .andExpect(jsonPath("$.criteriaBreakdown[0].weight", is(0.25)))
            .andExpect(jsonPath("$.criteriaBreakdown[0].contributionPoints", is(10.0)))
            .andExpect(jsonPath("$.criteriaBreakdown[5].indicatorCode", is("incident_history")))
            .andExpect(jsonPath("$.criteriaBreakdown[5].contributionPoints", is(2.5)))
            .andExpect(jsonPath("$.criteriaBreakdown[7].indicatorCode", is("user_count")))
            .andExpect(jsonPath("$.criteriaBreakdown[7].observedValue", is("1000")))
            .andExpect(jsonPath("$.criteriaBreakdown[7].contributionPoints", is(2.5)));
    }
}
