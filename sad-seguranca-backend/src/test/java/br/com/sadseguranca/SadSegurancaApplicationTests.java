package br.com.sadseguranca;

import br.com.sadseguranca.entity.MethodologyVersion;
import br.com.sadseguranca.entity.RiskRule;
import br.com.sadseguranca.entity.RiskWeight;
import br.com.sadseguranca.repository.ApplicationRepository;
import br.com.sadseguranca.repository.ClusterRepository;
import br.com.sadseguranca.repository.MethodologyVersionRepository;
import br.com.sadseguranca.repository.RiskAssessmentRepository;
import br.com.sadseguranca.repository.RiskRuleRepository;
import br.com.sadseguranca.repository.RiskWeightRepository;
import br.com.sadseguranca.repository.SimulationRepository;
import br.com.sadseguranca.repository.UserRepository;
import br.com.sadseguranca.service.MethodologyService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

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
    private SimulationRepository simulationRepository;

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
        assertThat(migrationCount).isGreaterThanOrEqualTo(12);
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
}
