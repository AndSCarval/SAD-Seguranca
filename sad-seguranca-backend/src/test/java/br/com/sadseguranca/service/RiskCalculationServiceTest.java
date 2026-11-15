package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentIndicator;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.PriorityLevel;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RiskCalculationServiceTest {

    private RiskCalculationService calculationService;
    private Map<String, BigDecimal> standardWeights;

    @BeforeEach
    void setUp() {
        calculationService = new RiskCalculationService();
        standardWeights = Map.of(
            "critical_vulnerabilities", new BigDecimal("0.25"),
            "business_criticality", new BigDecimal("0.20"),
            "data_sensitivity", new BigDecimal("0.15"),
            "internet_exposure", new BigDecimal("0.10"),
            "total_vulnerabilities", new BigDecimal("0.10"),
            "incident_history", new BigDecimal("0.10"),
            "days_since_last_audit", new BigDecimal("0.05"),
            "user_count", new BigDecimal("0.05")
        );
    }

    // =========================================================================
    // 1. Testes de Normalização dos Oito Indicadores
    // =========================================================================

    @Test
    @DisplayName("Normalização: vulnerabilidades críticas (min(valor / 5, 1.0))")
    void testNormalizeCriticalVulnerabilities() {
        assertThat(calculationService.normalizeCriticalVulnerabilities(0)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeCriticalVulnerabilities(null)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeCriticalVulnerabilities(-2)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeCriticalVulnerabilities(1)).isEqualByComparingTo(new BigDecimal("0.2"));
        assertThat(calculationService.normalizeCriticalVulnerabilities(3)).isEqualByComparingTo(new BigDecimal("0.6"));
        assertThat(calculationService.normalizeCriticalVulnerabilities(5)).isEqualByComparingTo(BigDecimal.ONE);
        assertThat(calculationService.normalizeCriticalVulnerabilities(10)).isEqualByComparingTo(BigDecimal.ONE);
    }

    @Test
    @DisplayName("Normalização: criticidade do negócio (VITAL=1.0, ALTA=0.75, MEDIA=0.5, BAIXA=0.25)")
    void testNormalizeBusinessCriticality() {
        assertThat(calculationService.normalizeBusinessCriticality(BusinessCriticality.VITAL)).isEqualByComparingTo(new BigDecimal("1.0"));
        assertThat(calculationService.normalizeBusinessCriticality(BusinessCriticality.ALTA)).isEqualByComparingTo(new BigDecimal("0.75"));
        assertThat(calculationService.normalizeBusinessCriticality(BusinessCriticality.MEDIA)).isEqualByComparingTo(new BigDecimal("0.5"));
        assertThat(calculationService.normalizeBusinessCriticality(BusinessCriticality.BAIXA)).isEqualByComparingTo(new BigDecimal("0.25"));
        assertThat(calculationService.normalizeBusinessCriticality(null)).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    @DisplayName("Normalização: sensibilidade de dados (RESTRITO_LGPD=1.0, CONFIDENCIAL=0.75, INTERNO=0.5, PUBLICO=0.25)")
    void testNormalizeDataSensitivity() {
        assertThat(calculationService.normalizeDataSensitivity(DataSensitivity.RESTRITO_LGPD)).isEqualByComparingTo(new BigDecimal("1.0"));
        assertThat(calculationService.normalizeDataSensitivity(DataSensitivity.CONFIDENCIAL)).isEqualByComparingTo(new BigDecimal("0.75"));
        assertThat(calculationService.normalizeDataSensitivity(DataSensitivity.INTERNO)).isEqualByComparingTo(new BigDecimal("0.5"));
        assertThat(calculationService.normalizeDataSensitivity(DataSensitivity.PUBLICO)).isEqualByComparingTo(new BigDecimal("0.25"));
        assertThat(calculationService.normalizeDataSensitivity(null)).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    @DisplayName("Normalização: exposição à internet (true=1.0, false=0.0)")
    void testNormalizeInternetExposed() {
        assertThat(calculationService.normalizeInternetExposed(true)).isEqualByComparingTo(BigDecimal.ONE);
        assertThat(calculationService.normalizeInternetExposed(false)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeInternetExposed(null)).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    @DisplayName("Normalização: total de vulnerabilidades (min(valor / 25, 1.0))")
    void testNormalizeTotalVulnerabilities() {
        assertThat(calculationService.normalizeTotalVulnerabilities(0)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeTotalVulnerabilities(null)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeTotalVulnerabilities(-5)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeTotalVulnerabilities(10)).isEqualByComparingTo(new BigDecimal("0.4"));
        assertThat(calculationService.normalizeTotalVulnerabilities(25)).isEqualByComparingTo(BigDecimal.ONE);
        assertThat(calculationService.normalizeTotalVulnerabilities(50)).isEqualByComparingTo(BigDecimal.ONE);
    }

    @Test
    @DisplayName("Normalização: histórico de incidentes (min(valor / 4, 1.0))")
    void testNormalizeIncidentHistory() {
        assertThat(calculationService.normalizeIncidentHistory(0)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeIncidentHistory(null)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeIncidentHistory(-1)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeIncidentHistory(2)).isEqualByComparingTo(new BigDecimal("0.5"));
        assertThat(calculationService.normalizeIncidentHistory(4)).isEqualByComparingTo(BigDecimal.ONE);
        assertThat(calculationService.normalizeIncidentHistory(12)).isEqualByComparingTo(BigDecimal.ONE);
    }

    @Test
    @DisplayName("Normalização: dias desde a última auditoria (min(valor / 365, 1.0))")
    void testNormalizeDaysSinceLastAudit() {
        assertThat(calculationService.normalizeDaysSinceLastAudit(0)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeDaysSinceLastAudit(null)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeDaysSinceLastAudit(-10)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(calculationService.normalizeDaysSinceLastAudit(73)).isEqualByComparingTo(new BigDecimal("0.2"));
        assertThat(calculationService.normalizeDaysSinceLastAudit(365)).isEqualByComparingTo(BigDecimal.ONE);
        assertThat(calculationService.normalizeDaysSinceLastAudit(500)).isEqualByComparingTo(BigDecimal.ONE);
    }

    @Test
    @DisplayName("Normalização: contagem de usuários (faixas de corte)")
    void testNormalizeUserCount() {
        assertThat(calculationService.normalizeUserCount(100000)).isEqualByComparingTo(new BigDecimal("1.0"));
        assertThat(calculationService.normalizeUserCount(50000)).isEqualByComparingTo(new BigDecimal("1.0"));
        assertThat(calculationService.normalizeUserCount(49999)).isEqualByComparingTo(new BigDecimal("0.75"));
        assertThat(calculationService.normalizeUserCount(10000)).isEqualByComparingTo(new BigDecimal("0.75"));
        assertThat(calculationService.normalizeUserCount(9999)).isEqualByComparingTo(new BigDecimal("0.5"));
        assertThat(calculationService.normalizeUserCount(1000)).isEqualByComparingTo(new BigDecimal("0.5"));
        assertThat(calculationService.normalizeUserCount(999)).isEqualByComparingTo(new BigDecimal("0.25"));
        assertThat(calculationService.normalizeUserCount(100)).isEqualByComparingTo(new BigDecimal("0.25"));
        assertThat(calculationService.normalizeUserCount(99)).isEqualByComparingTo(new BigDecimal("0.1"));
        assertThat(calculationService.normalizeUserCount(0)).isEqualByComparingTo(new BigDecimal("0.1"));
        assertThat(calculationService.normalizeUserCount(null)).isEqualByComparingTo(new BigDecimal("0.1"));
    }

    // =========================================================================
    // 2. Testes de Cálculo do RPI (Soma Ponderada e Arredondamento)
    // =========================================================================

    @Test
    @DisplayName("Cálculo RPI: aplicação com valores máximos em todos indicadores deve resultar em 100.0")
    void testCalculateRpiMaximumValues() {
        Application maxApp = new Application();
        maxApp.setCriticalVulnerabilities(5);
        maxApp.setBusinessCriticality(BusinessCriticality.VITAL);
        maxApp.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
        maxApp.setInternetExposed(true);
        maxApp.setTotalVulnerabilities(25);
        maxApp.setIncidentHistory(4);
        maxApp.setDaysSinceLastAudit(365);
        maxApp.setUserCount(50000);

        BigDecimal rpi = calculationService.calculateRpi(maxApp, standardWeights);

        assertThat(rpi).isEqualByComparingTo(new BigDecimal("100.0"));
    }

    @Test
    @DisplayName("Cálculo RPI: aplicação com valores mínimos deve resultar em 9.3")
    void testCalculateRpiMinimumValues() {
        Application minApp = new Application();
        minApp.setCriticalVulnerabilities(0);
        minApp.setBusinessCriticality(BusinessCriticality.BAIXA);
        minApp.setDataSensitivity(DataSensitivity.PUBLICO);
        minApp.setInternetExposed(false);
        minApp.setTotalVulnerabilities(0);
        minApp.setIncidentHistory(0);
        minApp.setDaysSinceLastAudit(0);
        minApp.setUserCount(10);

        // Pesos:
        // businessCrit: 0.25 * 0.20 = 0.05
        // dataSens: 0.25 * 0.15 = 0.0375
        // userCount: 0.10 * 0.05 = 0.005
        // Soma = 0.0925 -> * 100 = 9.25 -> HALF_UP para 1 casa decimal = 9.3
        BigDecimal rpi = calculationService.calculateRpi(minApp, standardWeights);

        assertThat(rpi).isEqualByComparingTo(new BigDecimal("9.3"));
    }

    @Test
    @DisplayName("Cálculo RPI: aplicação intermediária com arredondamento correto de 1 casa decimal")
    void testCalculateRpiIntermediateValues() {
        Application app = new Application();
        app.setCriticalVulnerabilities(2); // 2/5 = 0.40 * 0.25 = 0.10
        app.setBusinessCriticality(BusinessCriticality.ALTA); // 0.75 * 0.20 = 0.15
        app.setDataSensitivity(DataSensitivity.CONFIDENCIAL); // 0.75 * 0.15 = 0.1125
        app.setInternetExposed(true); // 1.0 * 0.10 = 0.10
        app.setTotalVulnerabilities(10); // 10/25 = 0.40 * 0.10 = 0.04
        app.setIncidentHistory(1); // 1/4 = 0.25 * 0.10 = 0.025
        app.setDaysSinceLastAudit(73); // 73/365 = 0.20 * 0.05 = 0.01
        app.setUserCount(1000); // 0.50 * 0.05 = 0.025
        // Soma ponderada = 0.10 + 0.15 + 0.1125 + 0.10 + 0.04 + 0.025 + 0.01 + 0.025 = 0.5625
        // RPI = 0.5625 * 100 = 56.25 -> HALF_UP = 56.3

        BigDecimal rpi = calculationService.calculateRpi(app, standardWeights);

        assertThat(rpi).isEqualByComparingTo(new BigDecimal("56.3"));
    }

    // =========================================================================
    // 3. Testes de Classificação de Prioridade nos Limites Exatos (P1 a P4)
    // =========================================================================

    @ParameterizedTest(name = "RPI {0} deve ser classificado como prioridade {1}")
    @CsvSource({
        "100.0, P1",
        "85.5,  P1",
        "75.0,  P1",
        "74.9,  P2",
        "60.0,  P2",
        "55.0,  P2",
        "54.9,  P3",
        "40.0,  P3",
        "35.0,  P3",
        "34.9,  P4",
        "20.0,  P4",
        "9.3,   P4",
        "0.0,   P4"
    })
    @DisplayName("Classificação de prioridade nos limites de transição")
    void testClassifyPriorityBoundaries(String rpiStr, PriorityLevel expectedPriority) {
        BigDecimal rpi = new BigDecimal(rpiStr);
        PriorityLevel priority = calculationService.classifyPriority(rpi);
        assertThat(priority).isEqualTo(expectedPriority);
    }

    @Test
    @DisplayName("Classificação de prioridade: RPI nulo deve lançar IllegalArgumentException")
    void testClassifyPriorityNullThrowsException() {
        assertThatThrownBy(() -> calculationService.classifyPriority(null))
            .isInstanceOf(IllegalArgumentException.class);
    }

    // =========================================================================
    // 4. Testes de Detalhamento de Critérios (criteriaBreakdown)
    // =========================================================================

    @Test
    @DisplayName("Breakdown: deve retornar os 8 critérios com precisão de 4 casas decimais e soma coerente com RPI")
    void testBuildCriteriaBreakdownMatchesOfficialRpi() {
        Application app = new Application();
        app.setCriticalVulnerabilities(2);
        app.setBusinessCriticality(BusinessCriticality.ALTA);
        app.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
        app.setInternetExposed(true);
        app.setTotalVulnerabilities(10);
        app.setIncidentHistory(1);
        app.setDaysSinceLastAudit(100);
        app.setUserCount(1000);

        AssessmentIndicator indicatorSnapshot = new AssessmentIndicator();
        indicatorSnapshot.setCriticalVulnerabilities(2);
        indicatorSnapshot.setBusinessCriticality(BusinessCriticality.ALTA);
        indicatorSnapshot.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
        indicatorSnapshot.setInternetExposed(true);
        indicatorSnapshot.setTotalVulnerabilities(10);
        indicatorSnapshot.setIncidentHistory(1);
        indicatorSnapshot.setDaysSinceLastAudit(100);
        indicatorSnapshot.setUserCount(1000);

        BigDecimal officialRpi = calculationService.calculateRpi(app, standardWeights);
        List<AssessmentCriterionDto> breakdown = calculationService.buildCriteriaBreakdown(indicatorSnapshot, standardWeights);

        assertThat(breakdown).hasSize(8);
        assertThat(breakdown).extracting(AssessmentCriterionDto::indicatorCode).containsExactly(
            "critical_vulnerabilities",
            "business_criticality",
            "data_sensitivity",
            "internet_exposure",
            "total_vulnerabilities",
            "incident_history",
            "days_since_last_audit",
            "user_count"
        );

        assertThat(breakdown.get(5).indicatorCode()).isEqualTo("incident_history");
        assertThat(breakdown.get(5).observedValue()).isEqualTo("1");
        assertThat(breakdown.get(5).weight()).isEqualByComparingTo(new BigDecimal("0.10"));
        assertThat(breakdown.get(5).contributionPoints()).isEqualByComparingTo(new BigDecimal("2.5000"));

        assertThat(breakdown.get(7).indicatorCode()).isEqualTo("user_count");
        assertThat(breakdown.get(7).observedValue()).isEqualTo("1000");
        assertThat(breakdown.get(7).weight()).isEqualByComparingTo(new BigDecimal("0.05"));
        assertThat(breakdown.get(7).contributionPoints()).isEqualByComparingTo(new BigDecimal("2.5000"));

        breakdown.forEach(c -> assertThat(c.contributionPoints().scale()).isEqualTo(4));

        BigDecimal sumRoundedToOneDecimal = breakdown.stream()
            .map(AssessmentCriterionDto::contributionPoints)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(1, RoundingMode.HALF_UP);

        assertThat(sumRoundedToOneDecimal).isEqualByComparingTo(officialRpi);
    }

    @Test
    @DisplayName("Breakdown: valores mínimos devem somar 9.2500 e arredondar para 9.3 como o RPI oficial")
    void testBuildCriteriaBreakdownMinimumRoundingCoherence() {
        Application minApp = new Application();
        minApp.setCriticalVulnerabilities(0);
        minApp.setBusinessCriticality(BusinessCriticality.BAIXA);
        minApp.setDataSensitivity(DataSensitivity.PUBLICO);
        minApp.setInternetExposed(false);
        minApp.setTotalVulnerabilities(0);
        minApp.setIncidentHistory(0);
        minApp.setDaysSinceLastAudit(0);
        minApp.setUserCount(10);

        AssessmentIndicator snapshot = new AssessmentIndicator();
        snapshot.setCriticalVulnerabilities(0);
        snapshot.setBusinessCriticality(BusinessCriticality.BAIXA);
        snapshot.setDataSensitivity(DataSensitivity.PUBLICO);
        snapshot.setInternetExposed(false);
        snapshot.setTotalVulnerabilities(0);
        snapshot.setIncidentHistory(0);
        snapshot.setDaysSinceLastAudit(0);
        snapshot.setUserCount(10);

        BigDecimal officialRpi = calculationService.calculateRpi(minApp, standardWeights);
        List<AssessmentCriterionDto> breakdown = calculationService.buildCriteriaBreakdown(snapshot, standardWeights);

        BigDecimal exactSum = breakdown.stream()
            .map(AssessmentCriterionDto::contributionPoints)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        assertThat(exactSum).isEqualByComparingTo(new BigDecimal("9.2500"));
        assertThat(exactSum.setScale(1, RoundingMode.HALF_UP)).isEqualByComparingTo(officialRpi);
    }

    @Test
    @DisplayName("Breakdown: deve retornar lista vazia quando snapshot ou pesos estiverem ausentes")
    void testBuildCriteriaBreakdownReturnsEmptyForMissingHistoricalData() {
        AssessmentIndicator snapshot = new AssessmentIndicator();
        assertThat(calculationService.buildCriteriaBreakdown(null, standardWeights)).isEmpty();
        assertThat(calculationService.buildCriteriaBreakdown(snapshot, null)).isEmpty();
        assertThat(calculationService.buildCriteriaBreakdown(snapshot, Map.of())).isEmpty();
        assertThat(calculationService.buildCriteriaBreakdown(snapshot, Map.of("critical_vulnerabilities", new BigDecimal("0.25")))).isEmpty();
    }
}
