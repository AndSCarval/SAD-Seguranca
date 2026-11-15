package br.com.sadseguranca;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentIndicator;
import br.com.sadseguranca.entity.MethodologyVersion;
import br.com.sadseguranca.entity.RiskAssessment;
import br.com.sadseguranca.entity.RiskRule;
import br.com.sadseguranca.entity.RiskWeight;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.PriorityLevel;
import br.com.sadseguranca.repository.ApplicationRepository;
import br.com.sadseguranca.repository.AssessmentIndicatorRepository;
import br.com.sadseguranca.repository.ClusterRepository;
import br.com.sadseguranca.repository.MethodologyVersionRepository;
import br.com.sadseguranca.repository.RiskAssessmentRepository;
import br.com.sadseguranca.repository.RiskRuleRepository;
import br.com.sadseguranca.repository.RiskWeightRepository;
import br.com.sadseguranca.repository.SimulationRepository;
import br.com.sadseguranca.repository.UserRepository;
import br.com.sadseguranca.service.MethodologyService;
import br.com.sadseguranca.service.RiskAssessmentService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

@SpringBootTest
class SadSegurancaApplicationTests {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private MethodologyService methodologyService;

    @Autowired
    private MethodologyVersionRepository methodologyVersionRepository;

    @Autowired
    private RiskWeightRepository riskWeightRepository;

    @Autowired
    private RiskRuleRepository riskRuleRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private ClusterRepository clusterRepository;

    @Autowired
    private RiskAssessmentRepository riskAssessmentRepository;

    @Autowired
    private AssessmentIndicatorRepository assessmentIndicatorRepository;

    @Autowired
    private SimulationRepository simulationRepository;

    @Autowired
    private RiskAssessmentService riskAssessmentService;

    @Test
    @DisplayName("Deve carregar o contexto da aplicacao e validar schema com Flyway e Hibernate")
    void contextLoads() {
        assertThat(jdbcTemplate).isNotNull();
        assertThat(userRepository).isNotNull();
        assertThat(applicationRepository).isNotNull();
        assertThat(clusterRepository).isNotNull();
        assertThat(riskAssessmentRepository).isNotNull();
        assertThat(simulationRepository).isNotNull();
    }

    @Test
    @DisplayName("Deve confirmar a aplicacao de todas as migrations do Flyway")
    void shouldHaveExecutedAllFlywayMigrations() {
        Integer migrationCount = jdbcTemplate.queryForObject(
            "SELECT count(*) FROM flyway_schema_history WHERE success = true",
            Integer.class
        );
        assertThat(migrationCount).isNotNull();
        assertThat(migrationCount).isGreaterThanOrEqualTo(13);
    }

    @Test
    @DisplayName("Deve confirmar a existencia de todas as 11 tabelas relacionais do modelo")
    void shouldHaveAllRelationalTablesInDatabase() {
        List<String> expectedTables = List.of(
            "users",
            "applications",
            "methodology_versions",
            "risk_weights",
            "risk_rules",
            "clusters",
            "risk_assessments",
            "assessment_indicators",
            "assessment_rules",
            "simulations",
            "simulation_indicators"
        );

        for (String table : expectedTables) {
            Integer exists = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?",
                Integer.class,
                table
            );
            assertThat(exists).as("Tabela '%s' deve existir no banco de dados", table).isEqualTo(1);
        }
    }

    @Test
    @DisplayName("Deve carregar a versao inicial da metodologia (1.0.0) e validar que a soma dos pesos e exatamente 1.0000")
    void shouldValidateInitialMethodologyWeightsSumToOne() {
        Optional<MethodologyVersion> activeVersionOpt = methodologyVersionRepository.findFirstByActiveTrueOrderByCreatedAtDesc();
        assertThat(activeVersionOpt).isPresent();

        MethodologyVersion version = activeVersionOpt.get();
        assertThat(version.getVersion()).isEqualTo("1.0.0");

        List<RiskWeight> weights = riskWeightRepository.findByMethodologyVersionId(version.getId());
        assertThat(weights).hasSize(8);

        BigDecimal sum = methodologyService.calculateTotalWeight(version.getId());
        assertThat(sum).isEqualByComparingTo(new BigDecimal("1.0000"));

        assertDoesNotThrow(() -> methodologyService.validateMethodologyWeights(version.getId()));
    }

    @Test
    @DisplayName("Deve conferir que os 8 pesos individuais correspondem a especificacao exata da metodologia")
    void shouldHaveExactWeightsPerIndicator() {
        MethodologyVersion version = methodologyService.getActiveMethodologyVersion();

        Map<String, String> expectedWeights = Map.of(
            "critical_vulnerabilities", "0.2500",
            "business_criticality", "0.2000",
            "data_sensitivity", "0.1500",
            "internet_exposure", "0.1000",
            "total_vulnerabilities", "0.1000",
            "incident_history", "0.1000",
            "days_since_last_audit", "0.0500",
            "user_count", "0.0500"
        );

        for (Map.Entry<String, String> entry : expectedWeights.entrySet()) {
            Optional<RiskWeight> rw = riskWeightRepository.findByMethodologyVersionIdAndIndicatorCode(
                version.getId(),
                entry.getKey()
            );
            assertThat(rw).as("Peso para o indicador '%s' deve existir", entry.getKey()).isPresent();
            assertThat(rw.get().getWeight()).isEqualByComparingTo(new BigDecimal(entry.getValue()));
        }
    }

    @Test
    @DisplayName("Deve conferir o cadastro das 4 regras de salvaguarda (R1 a R4)")
    void shouldHaveFourInitialSafeguardRules() {
        MethodologyVersion version = methodologyService.getActiveMethodologyVersion();

        List<RiskRule> rules = riskRuleRepository.findByMethodologyVersionId(version.getId());
        assertThat(rules).hasSize(4);

        assertThat(rules).extracting(RiskRule::getCode)
            .containsExactlyInAnyOrder("R1", "R2", "R3", "R4");

        Optional<RiskRule> r1 = riskRuleRepository.findByMethodologyVersionIdAndCode(version.getId(), "R1");
        assertThat(r1).isPresent();
        assertThat(r1.get().getName()).isEqualTo("Hard Stop LGPD");

        Optional<RiskRule> r2 = riskRuleRepository.findByMethodologyVersionIdAndCode(version.getId(), "R2");
        assertThat(r2).isPresent();
        assertThat(r2.get().getName()).isEqualTo("Audit overdue");

        Optional<RiskRule> r3 = riskRuleRepository.findByMethodologyVersionIdAndCode(version.getId(), "R3");
        assertThat(r3).isPresent();
        assertThat(r3.get().getName()).isEqualTo("Low impact");

        Optional<RiskRule> r4 = riskRuleRepository.findByMethodologyVersionIdAndCode(version.getId(), "R4");
        assertThat(r4).isPresent();
        assertThat(r4.get().getName()).isEqualTo("Technical debt");
    }

    @Test
    @DisplayName("Deve avaliar uma aplicação no banco contra a metodologia ativa e persistir histórico e snapshot")
    void shouldEvaluateApplicationAgainstActiveMethodologyAndPersist() {
        Application app = new Application();
        app.setCode("APP-INT-EVAL-" + UUID.randomUUID().toString().substring(0, 8));
        app.setName("Aplicação Teste Avaliação");
        app.setCriticalVulnerabilities(5);
        app.setBusinessCriticality(BusinessCriticality.VITAL);
        app.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
        app.setInternetExposed(true);
        app.setTotalVulnerabilities(25);
        app.setIncidentHistory(4);
        app.setDaysSinceLastAudit(365);
        app.setUserCount(50000);
        app.setActive(true);

        Application savedApp = applicationRepository.save(app);

        RiskAssessmentDto assessmentDto = riskAssessmentService.evaluateApplication(savedApp.getId());

        assertThat(assessmentDto).isNotNull();
        assertThat(assessmentDto.rpiScore()).isEqualByComparingTo(new BigDecimal("100.0"));
        assertThat(assessmentDto.initialPriority()).isEqualTo(PriorityLevel.P1);
        assertThat(assessmentDto.priority()).isEqualTo(PriorityLevel.P1);
        assertThat(assessmentDto.technicalDebtAlert()).isTrue();
        assertThat(assessmentDto.triggeredRules()).hasSize(3);

        Optional<RiskAssessment> assessmentOpt = riskAssessmentRepository.findById(assessmentDto.id());
        assertThat(assessmentOpt).isPresent();
        assertThat(assessmentOpt.get().getInitialPriority()).isEqualTo(PriorityLevel.P1);
        assertThat(assessmentOpt.get().getPriority()).isEqualTo(PriorityLevel.P1);
        assertThat(assessmentOpt.get().getTechnicalDebtAlert()).isTrue();

        Integer ruleCount = jdbcTemplate.queryForObject(
            "SELECT count(*) FROM assessment_rules WHERE assessment_id = ?",
            Integer.class,
            assessmentDto.id()
        );
        assertThat(ruleCount).isEqualTo(3);

        Optional<AssessmentIndicator> indicatorOpt = assessmentIndicatorRepository.findById(assessmentDto.id());
        assertThat(indicatorOpt).isPresent();
        assertThat(indicatorOpt.get().getCriticalVulnerabilities()).isEqualTo(5);
        assertThat(indicatorOpt.get().getBusinessCriticality()).isEqualTo(BusinessCriticality.VITAL);
    }

    @Test
    @DisplayName("Deve persistir regras disparadas, initial_priority e final_priority com efeito de R2 (auditoria vencida)")
    void shouldPersistTriggeredRulesAndInitialVsFinalPriority() {
        Application app = new Application();
        app.setCode("APP-RULE-EVAL-" + UUID.randomUUID().toString().substring(0, 8));
        app.setName("Aplicação Teste Regras VITAL");
        app.setCriticalVulnerabilities(0);
        app.setBusinessCriticality(BusinessCriticality.VITAL);
        app.setDataSensitivity(DataSensitivity.INTERNO);
        app.setInternetExposed(false);
        app.setTotalVulnerabilities(8);
        app.setIncidentHistory(1);
        app.setDaysSinceLastAudit(200); // R2 dispara (> 180 e VITAL)
        app.setUserCount(500);
        app.setActive(true);

        Application savedApp = applicationRepository.save(app);

        RiskAssessmentDto assessmentDto = riskAssessmentService.evaluateApplication(savedApp.getId());

        assertThat(assessmentDto).isNotNull();
        assertThat(assessmentDto.initialPriority()).isNotNull();
        assertThat(assessmentDto.priority()).isNotNull();
        // R2 eleva prioridade em 1 faixa
        assertThat(assessmentDto.triggeredRules()).anyMatch(r -> "R2".equals(r.ruleCode()));
        assertThat(assessmentDto.technicalDebtAlert()).isFalse();

        // Verificar persistência direta no banco de dados
        Map<String, Object> dbRow = jdbcTemplate.queryForMap(
            "SELECT initial_priority, priority, technical_debt_alert FROM risk_assessments WHERE id = ?",
            assessmentDto.id()
        );
        assertThat(dbRow.get("initial_priority")).isEqualTo(assessmentDto.initialPriority().name());
        assertThat(dbRow.get("priority")).isEqualTo(assessmentDto.priority().name());
        assertThat(dbRow.get("technical_debt_alert")).isEqualTo(false);

        List<Map<String, Object>> ruleRows = jdbcTemplate.queryForList(
            "SELECT rule_code, effect, description FROM assessment_rules WHERE assessment_id = ?",
            assessmentDto.id()
        );
        assertThat(ruleRows).hasSize(1);
        assertThat(ruleRows.getFirst().get("rule_code")).isEqualTo("R2");
        assertThat(ruleRows.getFirst().get("effect")).isEqualTo("ELEVATED_PRIORITY");
    }

    @Test
    @DisplayName("Deve retornar criteriaBreakdown dos 8 critérios vinculado ao snapshot mesmo após alteração cadastral da aplicação")
    void shouldPreserveSnapshotCriteriaBreakdownAfterApplicationMutation() {
        Application app = new Application();
        app.setCode("APP-SNAP-EVAL-" + UUID.randomUUID().toString().substring(0, 8));
        app.setName("Aplicação Teste Snapshot Breakdown");
        app.setCriticalVulnerabilities(3);
        app.setBusinessCriticality(BusinessCriticality.ALTA);
        app.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
        app.setInternetExposed(true);
        app.setTotalVulnerabilities(12);
        app.setIncidentHistory(2);
        app.setDaysSinceLastAudit(90);
        app.setUserCount(15000);
        app.setActive(true);

        Application savedApp = applicationRepository.save(app);

        RiskAssessmentDto evaluated = riskAssessmentService.evaluateApplication(savedApp.getId());
        assertThat(evaluated.criteriaBreakdown()).hasSize(8);

        BigDecimal evaluatedSum = evaluated.criteriaBreakdown().stream()
            .map(AssessmentCriterionDto::contributionPoints)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(1, RoundingMode.HALF_UP);
        assertThat(evaluatedSum).isEqualByComparingTo(evaluated.rpiScore());

        // Altera indicadores atuais da aplicação após a avaliação
        savedApp.setCriticalVulnerabilities(0);
        savedApp.setBusinessCriticality(BusinessCriticality.BAIXA);
        savedApp.setDataSensitivity(DataSensitivity.PUBLICO);
        savedApp.setInternetExposed(false);
        savedApp.setTotalVulnerabilities(1);
        savedApp.setIncidentHistory(0);
        savedApp.setDaysSinceLastAudit(5);
        savedApp.setUserCount(20);
        applicationRepository.save(savedApp);

        RiskAssessmentDto consulted = riskAssessmentService.getLatestByApplicationId(savedApp.getId());
        assertThat(consulted.criteriaBreakdown()).hasSize(8);
        assertThat(consulted.criteriaBreakdown().get(0).observedValue()).isEqualTo("3");
        assertThat(consulted.criteriaBreakdown().get(1).observedValue()).isEqualTo("ALTA");
        assertThat(consulted.criteriaBreakdown().get(5).observedValue()).isEqualTo("2");
        assertThat(consulted.criteriaBreakdown().get(7).observedValue()).isEqualTo("15000");

        BigDecimal consultedSum = consulted.criteriaBreakdown().stream()
            .map(AssessmentCriterionDto::contributionPoints)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(1, RoundingMode.HALF_UP);
        assertThat(consultedSum).isEqualByComparingTo(consulted.rpiScore());
    }
}
