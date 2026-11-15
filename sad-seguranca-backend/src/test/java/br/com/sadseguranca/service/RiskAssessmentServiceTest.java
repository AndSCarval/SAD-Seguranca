package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentIndicator;
import br.com.sadseguranca.entity.MethodologyVersion;
import br.com.sadseguranca.entity.RiskAssessment;
import br.com.sadseguranca.entity.RiskWeight;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.PriorityLevel;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.mapper.RiskAssessmentMapper;
import br.com.sadseguranca.repository.ApplicationRepository;
import br.com.sadseguranca.repository.RiskAssessmentRepository;
import br.com.sadseguranca.repository.RiskWeightRepository;
import br.com.sadseguranca.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RiskAssessmentServiceTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private RiskAssessmentRepository riskAssessmentRepository;

    @Mock
    private MethodologyService methodologyService;

    @Mock
    private RiskWeightRepository riskWeightRepository;

    @Mock
    private RiskCalculationService riskCalculationService;

    @Spy
    private RiskRuleEngineService riskRuleEngineService = new RiskRuleEngineService();

    @Spy
    private RiskAssessmentMapper riskAssessmentMapper;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private RiskAssessmentService riskAssessmentService;

    private UUID applicationId;
    private Application application;
    private MethodologyVersion methodologyVersion;
    private List<RiskWeight> riskWeights;

    @BeforeEach
    void setUp() {
        applicationId = UUID.randomUUID();

        application = new Application();
        application.setId(applicationId);
        application.setCode("APP-FIN-01");
        application.setName("Sistema Financeiro");
        application.setCriticalVulnerabilities(3);
        application.setBusinessCriticality(BusinessCriticality.ALTA);
        application.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
        application.setInternetExposed(true);
        application.setTotalVulnerabilities(15);
        application.setIncidentHistory(2);
        application.setDaysSinceLastAudit(120);
        application.setUserCount(5000);
        application.setActive(true);

        methodologyVersion = new MethodologyVersion();
        methodologyVersion.setId(UUID.randomUUID());
        methodologyVersion.setVersion("1.0.0");
        methodologyVersion.setActive(true);

        riskWeights = List.of(
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "critical_vulnerabilities", new BigDecimal("0.2500")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "business_criticality", new BigDecimal("0.2000")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "data_sensitivity", new BigDecimal("0.1500")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "internet_exposure", new BigDecimal("0.1000")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "total_vulnerabilities", new BigDecimal("0.1000")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "incident_history", new BigDecimal("0.1000")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "days_since_last_audit", new BigDecimal("0.0500")),
            new RiskWeight(UUID.randomUUID(), methodologyVersion, "user_count", new BigDecimal("0.0500"))
        );

        lenient().when(riskCalculationService.buildCriteriaBreakdown(any(), any()))
            .thenAnswer(inv -> new RiskCalculationService().buildCriteriaBreakdown(inv.getArgument(0), inv.getArgument(1)));
    }

    @Test
    @DisplayName("Deve avaliar aplicação ativa com sucesso, persistindo assessment e snapshot dos indicadores")
    void shouldEvaluateActiveApplicationSuccessfully() {
        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.of(application));
        when(methodologyService.getActiveMethodologyVersion()).thenReturn(methodologyVersion);
        when(riskWeightRepository.findByMethodologyVersionId(methodologyVersion.getId())).thenReturn(riskWeights);

        BigDecimal calculatedRpi = new BigDecimal("65.4");
        when(riskCalculationService.calculateRpi(eq(application), any())).thenReturn(calculatedRpi);
        when(riskCalculationService.classifyPriority(calculatedRpi)).thenReturn(PriorityLevel.P2);

        when(riskAssessmentRepository.save(any(RiskAssessment.class))).thenAnswer(inv -> {
            RiskAssessment a = inv.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        RiskAssessmentDto result = riskAssessmentService.evaluateApplication(applicationId);

        assertThat(result).isNotNull();
        assertThat(result.applicationId()).isEqualTo(applicationId);
        assertThat(result.methodologyVersionId()).isEqualTo(methodologyVersion.getId());
        assertThat(result.rpiScore()).isEqualByComparingTo(calculatedRpi);
        assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P2);
        assertThat(result.priority()).isEqualTo(PriorityLevel.P2);
        assertThat(result.technicalDebtAlert()).isTrue();
        assertThat(result.triggeredRules()).hasSize(1);
        assertThat(result.triggeredRules().getFirst().ruleCode()).isEqualTo("R4");

        ArgumentCaptor<RiskAssessment> assessmentCaptor = ArgumentCaptor.forClass(RiskAssessment.class);
        verify(riskAssessmentRepository).save(assessmentCaptor.capture());
        RiskAssessment captured = assessmentCaptor.getValue();

        assertThat(captured.getRpiScore()).isEqualByComparingTo(calculatedRpi);
        assertThat(captured.getInitialPriority()).isEqualTo(PriorityLevel.P2);
        assertThat(captured.getPriority()).isEqualTo(PriorityLevel.P2);
        assertThat(captured.getTechnicalDebtAlert()).isTrue();
        assertThat(captured.getRules()).hasSize(1);
        assertThat(captured.getRules().getFirst().getRuleCode()).isEqualTo("R4");
        assertThat(captured.getApplication()).isEqualTo(application);
        assertThat(captured.getMethodologyVersion()).isEqualTo(methodologyVersion);

        AssessmentIndicator capturedIndicators = captured.getIndicators();
        assertThat(capturedIndicators).isNotNull();
        assertThat(capturedIndicators.getCriticalVulnerabilities()).isEqualTo(3);
        assertThat(capturedIndicators.getBusinessCriticality()).isEqualTo(BusinessCriticality.ALTA);
        assertThat(capturedIndicators.getDataSensitivity()).isEqualTo(DataSensitivity.CONFIDENCIAL);
        assertThat(capturedIndicators.getInternetExposed()).isTrue();
        assertThat(capturedIndicators.getTotalVulnerabilities()).isEqualTo(15);
        assertThat(capturedIndicators.getIncidentHistory()).isEqualTo(2);
        assertThat(capturedIndicators.getDaysSinceLastAudit()).isEqualTo(120);
        assertThat(capturedIndicators.getUserCount()).isEqualTo(5000);

        verify(applicationRepository).save(application);
    }

    @Test
    @DisplayName("Deve vincular usuário avaliador quando informado e existente")
    void shouldLinkAssessedByUserWhenProvided() {
        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setName("Analista de Segurança");

        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.of(application));
        when(methodologyService.getActiveMethodologyVersion()).thenReturn(methodologyVersion);
        when(riskWeightRepository.findByMethodologyVersionId(methodologyVersion.getId())).thenReturn(riskWeights);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        BigDecimal calculatedRpi = new BigDecimal("80.0");
        when(riskCalculationService.calculateRpi(eq(application), any())).thenReturn(calculatedRpi);
        when(riskCalculationService.classifyPriority(calculatedRpi)).thenReturn(PriorityLevel.P1);

        when(riskAssessmentRepository.save(any(RiskAssessment.class))).thenAnswer(inv -> {
            RiskAssessment a = inv.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        RiskAssessmentDto result = riskAssessmentService.evaluateApplication(applicationId, userId);

        assertThat(result.assessedBy()).isEqualTo(userId);
        assertThat(result.priority()).isEqualTo(PriorityLevel.P1);
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException quando aplicação não existir ou estiver inativa")
    void shouldThrowNotFoundWhenApplicationDoesNotExistOrIsInactive() {
        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> riskAssessmentService.evaluateApplication(applicationId))
            .isInstanceOf(ResourceNotFoundException.class)
            .hasMessageContaining("Aplicação não encontrada ou inativa");
    }

    @Test
    @DisplayName("Deve buscar avaliação por ID com sucesso")
    void shouldFindByIdSuccessfully() {
        UUID assessmentId = UUID.randomUUID();
        RiskAssessment assessment = new RiskAssessment();
        assessment.setId(assessmentId);
        assessment.setApplication(application);
        assessment.setMethodologyVersion(methodologyVersion);
        assessment.setRpiScore(new BigDecimal("45.0"));
        assessment.setPriority(PriorityLevel.P3);

        when(riskAssessmentRepository.findById(assessmentId)).thenReturn(Optional.of(assessment));

        RiskAssessmentDto result = riskAssessmentService.findById(assessmentId);

        assertThat(result).isNotNull();
        assertThat(result.id()).isEqualTo(assessmentId);
        assertThat(result.rpiScore()).isEqualByComparingTo(new BigDecimal("45.0"));
        assertThat(result.priority()).isEqualTo(PriorityLevel.P3);
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException quando avaliação não existir por ID")
    void shouldThrowNotFoundWhenAssessmentDoesNotExist() {
        UUID assessmentId = UUID.randomUUID();
        when(riskAssessmentRepository.findById(assessmentId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> riskAssessmentService.findById(assessmentId))
            .isInstanceOf(ResourceNotFoundException.class)
            .hasMessageContaining("Avaliação de risco não encontrada para o ID");
    }

    @Test
    @DisplayName("Deve buscar histórico de avaliações de uma aplicação ativa")
    void shouldGetHistoryByApplicationId() {
        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.of(application));

        RiskAssessment a1 = new RiskAssessment();
        a1.setId(UUID.randomUUID());
        a1.setApplication(application);
        a1.setMethodologyVersion(methodologyVersion);
        a1.setRpiScore(new BigDecimal("70.0"));
        a1.setPriority(PriorityLevel.P2);

        when(riskAssessmentRepository.findByApplicationIdOrderByCreatedAtDesc(applicationId))
            .thenReturn(List.of(a1));

        List<RiskAssessmentDto> history = riskAssessmentService.getHistoryByApplicationId(applicationId);

        assertThat(history).hasSize(1);
        assertThat(history.get(0).rpiScore()).isEqualByComparingTo(new BigDecimal("70.0"));
    }

    @Test
    @DisplayName("Deve aplicar R1 ao avaliar aplicação e alterar prioridade de P3 para P1")
    void shouldApplyR1WhenEvaluatingApplication() {
        application.setInternetExposed(true);
        application.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
        application.setCriticalVulnerabilities(2);
        application.setTotalVulnerabilities(10); // R4 não aciona

        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.of(application));
        when(methodologyService.getActiveMethodologyVersion()).thenReturn(methodologyVersion);
        when(riskWeightRepository.findByMethodologyVersionId(methodologyVersion.getId())).thenReturn(riskWeights);

        BigDecimal calculatedRpi = new BigDecimal("48.0");
        when(riskCalculationService.calculateRpi(eq(application), any())).thenReturn(calculatedRpi);
        when(riskCalculationService.classifyPriority(calculatedRpi)).thenReturn(PriorityLevel.P3);

        when(riskAssessmentRepository.save(any(RiskAssessment.class))).thenAnswer(inv -> {
            RiskAssessment a = inv.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        RiskAssessmentDto result = riskAssessmentService.evaluateApplication(applicationId);

        assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P3);
        assertThat(result.priority()).isEqualTo(PriorityLevel.P1);
        assertThat(result.technicalDebtAlert()).isFalse();
        assertThat(result.triggeredRules()).hasSize(1);
        assertThat(result.triggeredRules().getFirst().ruleCode()).isEqualTo("R1");
        assertThat(result.triggeredRules().getFirst().effect()).isEqualTo("FORCED_P1");
    }

    @Test
    @DisplayName("Deve aplicar R2 ao avaliar aplicação e elevar prioridade de P4 para P3")
    void shouldApplyR2WhenEvaluatingApplication() {
        application.setBusinessCriticality(BusinessCriticality.VITAL);
        application.setDaysSinceLastAudit(200);
        application.setTotalVulnerabilities(8); // R4 não aciona

        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.of(application));
        when(methodologyService.getActiveMethodologyVersion()).thenReturn(methodologyVersion);
        when(riskWeightRepository.findByMethodologyVersionId(methodologyVersion.getId())).thenReturn(riskWeights);

        BigDecimal calculatedRpi = new BigDecimal("30.0");
        when(riskCalculationService.calculateRpi(eq(application), any())).thenReturn(calculatedRpi);
        when(riskCalculationService.classifyPriority(calculatedRpi)).thenReturn(PriorityLevel.P4);

        when(riskAssessmentRepository.save(any(RiskAssessment.class))).thenAnswer(inv -> {
            RiskAssessment a = inv.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        RiskAssessmentDto result = riskAssessmentService.evaluateApplication(applicationId);

        assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P4);
        assertThat(result.priority()).isEqualTo(PriorityLevel.P3);
        assertThat(result.triggeredRules()).hasSize(1);
        assertThat(result.triggeredRules().getFirst().ruleCode()).isEqualTo("R2");
    }

    @Test
    @DisplayName("Deve aplicar R3 ao avaliar aplicação e limitar prioridade ao teto P4")
    void shouldApplyR3WhenEvaluatingApplication() {
        application.setInternetExposed(false);
        application.setDataSensitivity(DataSensitivity.PUBLICO);
        application.setUserCount(50);
        application.setTotalVulnerabilities(5);

        when(applicationRepository.findByIdAndActiveTrue(applicationId)).thenReturn(Optional.of(application));
        when(methodologyService.getActiveMethodologyVersion()).thenReturn(methodologyVersion);
        when(riskWeightRepository.findByMethodologyVersionId(methodologyVersion.getId())).thenReturn(riskWeights);

        BigDecimal calculatedRpi = new BigDecimal("60.0");
        when(riskCalculationService.calculateRpi(eq(application), any())).thenReturn(calculatedRpi);
        when(riskCalculationService.classifyPriority(calculatedRpi)).thenReturn(PriorityLevel.P2);

        when(riskAssessmentRepository.save(any(RiskAssessment.class))).thenAnswer(inv -> {
            RiskAssessment a = inv.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        RiskAssessmentDto result = riskAssessmentService.evaluateApplication(applicationId);

        assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P2);
        assertThat(result.priority()).isEqualTo(PriorityLevel.P4);
        assertThat(result.triggeredRules()).hasSize(1);
        assertThat(result.triggeredRules().getFirst().ruleCode()).isEqualTo("R3");
    }

    @Test
    @DisplayName("Deve expor criteriaBreakdown com os 8 critérios do snapshot usando os pesos da metodologia vinculada à avaliação")
    void shouldBuildCriteriaBreakdownUsingAssessmentMethodologyVersionAndSnapshot() {
        UUID assessmentId = UUID.randomUUID();
        UUID oldVersionId = UUID.randomUUID();
        MethodologyVersion oldVersion = new MethodologyVersion();
        oldVersion.setId(oldVersionId);
        oldVersion.setVersion("0.9.0");
        oldVersion.setActive(false);

        List<RiskWeight> oldWeights = List.of(
            new RiskWeight(UUID.randomUUID(), oldVersion, "critical_vulnerabilities", new BigDecimal("0.3000")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "business_criticality", new BigDecimal("0.2000")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "data_sensitivity", new BigDecimal("0.1500")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "internet_exposure", new BigDecimal("0.1000")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "total_vulnerabilities", new BigDecimal("0.1000")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "incident_history", new BigDecimal("0.0500")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "days_since_last_audit", new BigDecimal("0.0500")),
            new RiskWeight(UUID.randomUUID(), oldVersion, "user_count", new BigDecimal("0.0500"))
        );

        // Estado atual da aplicação foi alterado após a avaliação
        application.setCriticalVulnerabilities(0);
        application.setUserCount(10);

        // Snapshot preservado na avaliação histórica
        AssessmentIndicator snapshot = new AssessmentIndicator();
        snapshot.setCriticalVulnerabilities(5);
        snapshot.setBusinessCriticality(BusinessCriticality.VITAL);
        snapshot.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
        snapshot.setInternetExposed(true);
        snapshot.setTotalVulnerabilities(10);
        snapshot.setIncidentHistory(2);
        snapshot.setDaysSinceLastAudit(180);
        snapshot.setUserCount(50000);

        RiskAssessment assessment = new RiskAssessment();
        assessment.setId(assessmentId);
        assessment.setApplication(application);
        assessment.setMethodologyVersion(oldVersion);
        assessment.setRpiScore(new BigDecimal("85.2"));
        assessment.setPriority(PriorityLevel.P1);
        assessment.setIndicators(snapshot);

        when(riskAssessmentRepository.findById(assessmentId)).thenReturn(Optional.of(assessment));
        when(riskWeightRepository.findByMethodologyVersionId(oldVersionId)).thenReturn(oldWeights);

        RiskAssessmentDto result = riskAssessmentService.findById(assessmentId);

        verify(methodologyService, never()).getActiveMethodologyVersion();
        verify(riskWeightRepository).findByMethodologyVersionId(oldVersionId);

        assertThat(result.criteriaBreakdown()).hasSize(8);
        assertThat(result.criteriaBreakdown().get(0).indicatorCode()).isEqualTo("critical_vulnerabilities");
        assertThat(result.criteriaBreakdown().get(0).observedValue()).isEqualTo("5");
        assertThat(result.criteriaBreakdown().get(0).weight()).isEqualByComparingTo(new BigDecimal("0.3000"));
        assertThat(result.criteriaBreakdown().get(0).contributionPoints()).isEqualByComparingTo(new BigDecimal("30.0000"));
        assertThat(result.criteriaBreakdown().get(7).indicatorCode()).isEqualTo("user_count");
        assertThat(result.criteriaBreakdown().get(7).observedValue()).isEqualTo("50000");

        BigDecimal sum = result.criteriaBreakdown().stream()
            .map(AssessmentCriterionDto::contributionPoints)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(1, RoundingMode.HALF_UP);
        assertThat(sum).isEqualByComparingTo(new BigDecimal("85.2"));
    }

    @Test
    @DisplayName("Deve consultar avaliação histórica sem snapshot retornando criteriaBreakdown vazio sem usar dados atuais")
    void shouldConsultHistoricalAssessmentWithoutSnapshotReturningEmptyBreakdown() {
        UUID assessmentId = UUID.randomUUID();
        RiskAssessment legacyAssessment = new RiskAssessment();
        legacyAssessment.setId(assessmentId);
        legacyAssessment.setApplication(application);
        legacyAssessment.setMethodologyVersion(methodologyVersion);
        legacyAssessment.setRpiScore(new BigDecimal("52.0"));
        legacyAssessment.setPriority(PriorityLevel.P3);
        legacyAssessment.setIndicators(null);

        when(riskAssessmentRepository.findById(assessmentId)).thenReturn(Optional.of(legacyAssessment));

        RiskAssessmentDto result = riskAssessmentService.findById(assessmentId);

        assertThat(result.rpiScore()).isEqualByComparingTo(new BigDecimal("52.0"));
        assertThat(result.criteriaBreakdown()).isEmpty();
    }
}
