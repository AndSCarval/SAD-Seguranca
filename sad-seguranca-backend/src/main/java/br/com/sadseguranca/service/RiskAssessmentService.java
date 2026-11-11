package br.com.sadseguranca.service;

import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentIndicator;
import br.com.sadseguranca.entity.AssessmentRule;
import br.com.sadseguranca.entity.Cluster;
import br.com.sadseguranca.entity.MethodologyVersion;
import br.com.sadseguranca.entity.RiskAssessment;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.PriorityLevel;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.repository.ApplicationRepository;
import br.com.sadseguranca.repository.RiskAssessmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class RiskAssessmentService {

    private final ApplicationRepository applicationRepository;
    private final RiskAssessmentRepository riskAssessmentRepository;
    private final MethodologyService methodologyService;

    public RiskAssessmentService(ApplicationRepository applicationRepository,
                                 RiskAssessmentRepository riskAssessmentRepository,
                                 MethodologyService methodologyService) {
        this.applicationRepository = applicationRepository;
        this.riskAssessmentRepository = riskAssessmentRepository;
        this.methodologyService = methodologyService;
    }

    public List<RiskAssessment> findHistoryByApplicationId(UUID applicationId) {
        return riskAssessmentRepository.findByApplicationIdOrderByCreatedAtDesc(applicationId);
    }

    public RiskAssessment findLatestByApplicationId(UUID applicationId) {
        return riskAssessmentRepository.findFirstByApplicationIdOrderByCreatedAtDesc(applicationId)
            .orElseThrow(() -> new ResourceNotFoundException("Nenhuma avaliacao encontrada para a aplicacao: " + applicationId));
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
        assessment.setPriority(priority);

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
}
