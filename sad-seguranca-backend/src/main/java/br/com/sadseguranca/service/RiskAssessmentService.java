package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.dto.RuleEvaluationResult;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentIndicator;
import br.com.sadseguranca.entity.AssessmentRule;
import br.com.sadseguranca.entity.Cluster;
import br.com.sadseguranca.entity.MethodologyVersion;
import br.com.sadseguranca.entity.RiskAssessment;
import br.com.sadseguranca.entity.RiskWeight;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.PriorityLevel;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.mapper.RiskAssessmentMapper;
import br.com.sadseguranca.repository.ApplicationRepository;
import br.com.sadseguranca.repository.RiskAssessmentRepository;
import br.com.sadseguranca.repository.RiskWeightRepository;
import br.com.sadseguranca.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class RiskAssessmentService {

    private final ApplicationRepository applicationRepository;
    private final RiskAssessmentRepository riskAssessmentRepository;
    private final MethodologyService methodologyService;
    private final RiskWeightRepository riskWeightRepository;
    private final RiskCalculationService riskCalculationService;
    private final RiskRuleEngineService riskRuleEngineService;
    private final RiskAssessmentMapper riskAssessmentMapper;
    private final UserRepository userRepository;

    public RiskAssessmentService(ApplicationRepository applicationRepository,
                                 RiskAssessmentRepository riskAssessmentRepository,
                                 MethodologyService methodologyService,
                                 RiskWeightRepository riskWeightRepository,
                                 RiskCalculationService riskCalculationService,
                                 RiskRuleEngineService riskRuleEngineService,
                                 RiskAssessmentMapper riskAssessmentMapper,
                                 UserRepository userRepository) {
        this.applicationRepository = applicationRepository;
        this.riskAssessmentRepository = riskAssessmentRepository;
        this.methodologyService = methodologyService;
        this.riskWeightRepository = riskWeightRepository;
        this.riskCalculationService = riskCalculationService;
        this.riskRuleEngineService = riskRuleEngineService;
        this.riskAssessmentMapper = riskAssessmentMapper;
        this.userRepository = userRepository;
    }

    public List<RiskAssessment> findHistoryByApplicationId(UUID applicationId) {
        return riskAssessmentRepository.findByApplicationIdOrderByCreatedAtDesc(applicationId);
    }

    public RiskAssessment findLatestByApplicationId(UUID applicationId) {
        return riskAssessmentRepository.findFirstByApplicationIdOrderByCreatedAtDesc(applicationId)
            .orElseThrow(() -> new ResourceNotFoundException("Nenhuma avaliação encontrada para a aplicação: " + applicationId));
    }

    public RiskAssessmentDto findById(UUID id) {
        RiskAssessment assessment = riskAssessmentRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Avaliação de risco não encontrada para o ID: " + id));
        return mapWithBreakdown(assessment);
    }

    public List<RiskAssessmentDto> getHistoryByApplicationId(UUID applicationId) {
        ensureApplicationExistsAndActive(applicationId);
        return riskAssessmentRepository.findByApplicationIdOrderByCreatedAtDesc(applicationId)
            .stream()
            .map(this::mapWithBreakdown)
            .toList();
    }

    public RiskAssessmentDto getLatestByApplicationId(UUID applicationId) {
        ensureApplicationExistsAndActive(applicationId);
        RiskAssessment assessment = riskAssessmentRepository.findFirstByApplicationIdOrderByCreatedAtDesc(applicationId)
            .orElseThrow(() -> new ResourceNotFoundException("Nenhuma avaliação encontrada para a aplicação: " + applicationId));
        return mapWithBreakdown(assessment);
    }

    /**
     * Realiza a avaliação de risco de uma aplicação ativa utilizando a metodologia ativa do banco.
     * Calcula o RPI, classifica a prioridade e persiste o registro histórico e o snapshot dos indicadores.
     */
    @Transactional
    public RiskAssessmentDto evaluateApplication(UUID applicationId) {
        return evaluateApplication(applicationId, null);
    }

    @Transactional
    public RiskAssessmentDto evaluateApplication(UUID applicationId, UUID assessedByUserId) {
        Application application = ensureApplicationExistsAndActive(applicationId);

        MethodologyVersion activeMethodology = methodologyService.getActiveMethodologyVersion();

        List<RiskWeight> weightsList = riskWeightRepository.findByMethodologyVersionId(activeMethodology.getId());
        Map<String, BigDecimal> weightsMap = weightsList.stream()
            .collect(Collectors.toMap(RiskWeight::getIndicatorCode, RiskWeight::getWeight));

        BigDecimal rpi = riskCalculationService.calculateRpi(application, weightsMap);
        PriorityLevel initialPriority = riskCalculationService.classifyPriority(rpi);
        RuleEvaluationResult ruleResult = riskRuleEngineService.evaluateRules(application, initialPriority);

        User assessedBy = null;
        if (assessedByUserId != null) {
            assessedBy = userRepository.findById(assessedByUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário avaliador não encontrado para o ID: " + assessedByUserId));
        }

        RiskAssessment assessment = new RiskAssessment();
        assessment.setApplication(application);
        assessment.setAssessedBy(assessedBy);
        assessment.setMethodologyVersion(activeMethodology);
        assessment.setCluster(null);
        assessment.setRpiScore(rpi);
        assessment.setInitialPriority(ruleResult.initialPriority());
        assessment.setPriority(ruleResult.finalPriority());
        assessment.setTechnicalDebtAlert(ruleResult.technicalDebtAlert());

        AssessmentIndicator snapshotIndicators = new AssessmentIndicator();
        snapshotIndicators.setCriticalVulnerabilities(application.getCriticalVulnerabilities());
        snapshotIndicators.setBusinessCriticality(application.getBusinessCriticality());
        snapshotIndicators.setDataSensitivity(application.getDataSensitivity());
        snapshotIndicators.setInternetExposed(application.getInternetExposed());
        snapshotIndicators.setTotalVulnerabilities(application.getTotalVulnerabilities());
        snapshotIndicators.setIncidentHistory(application.getIncidentHistory());
        snapshotIndicators.setDaysSinceLastAudit(application.getDaysSinceLastAudit());
        snapshotIndicators.setUserCount(application.getUserCount());
        assessment.setIndicators(snapshotIndicators);

        if (ruleResult.triggeredRules() != null) {
            for (AssessmentRule rule : ruleResult.triggeredRules()) {
                rule.setAssessment(assessment);
                assessment.getRules().add(rule);
            }
        }

        RiskAssessment saved = riskAssessmentRepository.save(assessment);
        applicationRepository.save(application);

        List<AssessmentCriterionDto> criteriaBreakdown = riskCalculationService.buildCriteriaBreakdown(
            saved.getIndicators(),
            weightsMap
        );
        return riskAssessmentMapper.toDto(saved, criteriaBreakdown);
    }

    /**
     * Registra uma nova avaliacao historica independente e atualiza os dados da aplicacao de forma transacional.
     * Nao sobrescreve registros anteriores de avaliacao.
     */
    @Transactional
    public RiskAssessment createHistoricalAssessment(UUID applicationId,
                                                     User assessedBy,
                                                     Cluster cluster,
                                                     BigDecimal rpiScore,
                                                     PriorityLevel priority,
                                                     List<AssessmentRule> triggeredRules) {
        Application application = applicationRepository.findById(applicationId)
            .orElseThrow(() -> new ResourceNotFoundException("Aplicacao nao encontrada para o ID: " + applicationId));

        MethodologyVersion activeMethodology = methodologyService.getActiveMethodologyVersion();

        // 1. Criar novo registro historico de avaliacao
        RiskAssessment assessment = new RiskAssessment();
        assessment.setApplication(application);
        assessment.setAssessedBy(assessedBy);
        assessment.setMethodologyVersion(activeMethodology);
        assessment.setCluster(cluster);
        assessment.setRpiScore(rpiScore);
        assessment.setInitialPriority(priority);
        assessment.setPriority(priority);

        boolean hasR4 = triggeredRules != null && triggeredRules.stream().anyMatch(r -> "R4".equalsIgnoreCase(r.getRuleCode()));
        assessment.setTechnicalDebtAlert(hasR4 || (application.getTotalVulnerabilities() != null && application.getTotalVulnerabilities() >= 15));

        // 2. Snapshot dos indicadores no momento exato da avaliacao
        AssessmentIndicator snapshotIndicators = new AssessmentIndicator();
        snapshotIndicators.setCriticalVulnerabilities(application.getCriticalVulnerabilities());
        snapshotIndicators.setBusinessCriticality(application.getBusinessCriticality());
        snapshotIndicators.setDataSensitivity(application.getDataSensitivity());
        snapshotIndicators.setInternetExposed(application.getInternetExposed());
        snapshotIndicators.setTotalVulnerabilities(application.getTotalVulnerabilities());
        snapshotIndicators.setIncidentHistory(application.getIncidentHistory());
        snapshotIndicators.setDaysSinceLastAudit(application.getDaysSinceLastAudit());
        snapshotIndicators.setUserCount(application.getUserCount());
        assessment.setIndicators(snapshotIndicators);

        // 3. Regras disparadas
        if (triggeredRules != null) {
            for (AssessmentRule rule : triggeredRules) {
                rule.setAssessment(assessment);
                assessment.getRules().add(rule);
            }
        }

        // 4. Salvar avaliacao de forma imutavel
        RiskAssessment savedAssessment = riskAssessmentRepository.save(assessment);

        // 5. Atualizar timestamp da aplicacao mantendo a transacao atomica
        applicationRepository.save(application);

        return savedAssessment;
    }

    private RiskAssessmentDto mapWithBreakdown(RiskAssessment assessment) {
        if (assessment == null) {
            return riskAssessmentMapper.toDto(null);
        }

        if (assessment.getIndicators() == null
            || assessment.getMethodologyVersion() == null
            || assessment.getMethodologyVersion().getId() == null) {
            return riskAssessmentMapper.toDto(assessment, List.of());
        }

        List<RiskWeight> weightsList = riskWeightRepository.findByMethodologyVersionId(
            assessment.getMethodologyVersion().getId()
        );
        if (weightsList == null || weightsList.isEmpty()) {
            return riskAssessmentMapper.toDto(assessment, List.of());
        }

        Map<String, BigDecimal> weightsMap = weightsList.stream()
            .collect(Collectors.toMap(RiskWeight::getIndicatorCode, RiskWeight::getWeight));

        List<AssessmentCriterionDto> breakdown = riskCalculationService.buildCriteriaBreakdown(
            assessment.getIndicators(),
            weightsMap
        );
        return riskAssessmentMapper.toDto(assessment, breakdown);
    }

    private Application ensureApplicationExistsAndActive(UUID applicationId) {
        return applicationRepository.findByIdAndActiveTrue(applicationId)
            .orElseThrow(() -> new ResourceNotFoundException(
                String.format("Aplicação não encontrada ou inativa para o ID: %s", applicationId)
            ));
    }
}
