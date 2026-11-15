package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.RuleEvaluationResult;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentRule;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.PriorityLevel;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RiskRuleEngineServiceTest {

    private RiskRuleEngineService ruleEngineService;

    @BeforeEach
    void setUp() {
        ruleEngineService = new RiskRuleEngineService();
    }

    private Application createBaseApplication() {
        Application app = new Application();
        app.setId(UUID.randomUUID());
        app.setCode("APP-TEST-01");
        app.setName("App Teste");
        app.setCriticalVulnerabilities(0);
        app.setBusinessCriticality(BusinessCriticality.MEDIA);
        app.setDataSensitivity(DataSensitivity.INTERNO);
        app.setInternetExposed(false);
        app.setTotalVulnerabilities(5);
        app.setIncidentHistory(0);
        app.setDaysSinceLastAudit(60);
        app.setUserCount(500);
        app.setActive(true);
        return app;
    }

    @Nested
    @DisplayName("Regra R1 – Hard Stop LGPD")
    class RuleR1Tests {

        @Test
        @DisplayName("Deve acionar R1 e forçar prioridade P1 quando exposta à internet, dados RESTRITO_LGPD e vulnerabilidades críticas >= 1")
        void shouldTriggerR1AndForceP1() {
            Application app = createBaseApplication();
            app.setInternetExposed(true);
            app.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
            app.setCriticalVulnerabilities(1);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P1);
            assertThat(result.triggeredRules()).hasSize(1);

            AssessmentRule rule = result.triggeredRules().getFirst();
            assertThat(rule.getRuleCode()).isEqualTo("R1");
            assertThat(rule.getEffect()).isEqualTo("FORCED_P1");
            assertThat(rule.getDescription()).contains("Hard Stop LGPD");
        }

        @Test
        @DisplayName("Não deve acionar R1 se vulnerabilidades críticas for zero")
        void shouldNotTriggerR1WhenCriticalVulnerabilitiesZero() {
            Application app = createBaseApplication();
            app.setInternetExposed(true);
            app.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
            app.setCriticalVulnerabilities(0);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.triggeredRules()).noneMatch(r -> "R1".equals(r.getRuleCode()));
        }

        @Test
        @DisplayName("Não deve acionar R1 se não estiver exposta à internet")
        void shouldNotTriggerR1WhenNotInternetExposed() {
            Application app = createBaseApplication();
            app.setInternetExposed(false);
            app.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
            app.setCriticalVulnerabilities(2);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.triggeredRules()).noneMatch(r -> "R1".equals(r.getRuleCode()));
        }

        @Test
        @DisplayName("Não deve acionar R1 se sensibilidade dos dados não for RESTRITO_LGPD")
        void shouldNotTriggerR1WhenDataSensitivityNotRestritoLgpd() {
            Application app = createBaseApplication();
            app.setInternetExposed(true);
            app.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
            app.setCriticalVulnerabilities(3);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.triggeredRules()).noneMatch(r -> "R1".equals(r.getRuleCode()));
        }
    }

    @Nested
    @DisplayName("Regra R2 – Auditoria vencida")
    class RuleR2Tests {

        @Test
        @DisplayName("Deve acionar R2 no limite estrito: dias = 181 aciona, elevando a prioridade")
        void shouldTriggerR2WhenDaysGreaterThan180() {
            Application app = createBaseApplication();
            app.setBusinessCriticality(BusinessCriticality.VITAL);
            app.setDaysSinceLastAudit(181);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.triggeredRules()).hasSize(1);

            AssessmentRule rule = result.triggeredRules().getFirst();
            assertThat(rule.getRuleCode()).isEqualTo("R2");
            assertThat(rule.getEffect()).isEqualTo("ELEVATED_PRIORITY");
            assertThat(rule.getDescription()).contains("Auditoria vencida");
        }

        @Test
        @DisplayName("Não deve acionar R2 no limite de fronteira: dias = 180 (deve ser estritamente > 180)")
        void shouldNotTriggerR2WhenDaysExactly180() {
            Application app = createBaseApplication();
            app.setBusinessCriticality(BusinessCriticality.VITAL);
            app.setDaysSinceLastAudit(180);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.triggeredRules()).noneMatch(r -> "R2".equals(r.getRuleCode()));
        }

        @Test
        @DisplayName("Não deve acionar R2 se criticidade não for VITAL mesmo com dias > 180")
        void shouldNotTriggerR2WhenNotVital() {
            Application app = createBaseApplication();
            app.setBusinessCriticality(BusinessCriticality.ALTA);
            app.setDaysSinceLastAudit(300);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.triggeredRules()).noneMatch(r -> "R2".equals(r.getRuleCode()));
        }

        @ParameterizedTest
        @CsvSource({
            "P4, P3",
            "P3, P2",
            "P2, P1",
            "P1, P1"
        })
        @DisplayName("Deve elevar a prioridade em uma faixa sem ultrapassar P1 (P4->P3, P3->P2, P2->P1, P1->P1)")
        void shouldElevatePriorityCorrectly(PriorityLevel initial, PriorityLevel expectedFinal) {
            Application app = createBaseApplication();
            app.setBusinessCriticality(BusinessCriticality.VITAL);
            app.setDaysSinceLastAudit(200);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, initial);

            assertThat(result.initialPriority()).isEqualTo(initial);
            assertThat(result.finalPriority()).isEqualTo(expectedFinal);
            assertThat(result.triggeredRules()).anyMatch(r -> "R2".equals(r.getRuleCode()));
        }
    }

    @Nested
    @DisplayName("Regra R3 – Baixo impacto")
    class RuleR3Tests {

        @Test
        @DisplayName("Deve acionar R3 e forçar prioridade P4 quando rede interna, dados públicos e usuários <= 100")
        void shouldTriggerR3AndForceP4() {
            Application app = createBaseApplication();
            app.setInternetExposed(false);
            app.setDataSensitivity(DataSensitivity.PUBLICO);
            app.setUserCount(100);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P2);

            assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P4);
            assertThat(result.triggeredRules()).hasSize(1);

            AssessmentRule rule = result.triggeredRules().getFirst();
            assertThat(rule.getRuleCode()).isEqualTo("R3");
            assertThat(rule.getEffect()).isEqualTo("FORCED_P4");
            assertThat(rule.getDescription()).contains("Baixo impacto");
        }

        @Test
        @DisplayName("Não deve acionar R3 se usuários > 100")
        void shouldNotTriggerR3WhenUserCountGreaterThan100() {
            Application app = createBaseApplication();
            app.setInternetExposed(false);
            app.setDataSensitivity(DataSensitivity.PUBLICO);
            app.setUserCount(101);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P2);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.triggeredRules()).noneMatch(r -> "R3".equals(r.getRuleCode()));
        }

        @Test
        @DisplayName("Não deve acionar R3 se exposta à internet")
        void shouldNotTriggerR3WhenInternetExposed() {
            Application app = createBaseApplication();
            app.setInternetExposed(true);
            app.setDataSensitivity(DataSensitivity.PUBLICO);
            app.setUserCount(50);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P2);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.triggeredRules()).noneMatch(r -> "R3".equals(r.getRuleCode()));
        }

        @Test
        @DisplayName("Não deve acionar R3 se dados não forem públicos")
        void shouldNotTriggerR3WhenDataSensitivityNotPublico() {
            Application app = createBaseApplication();
            app.setInternetExposed(false);
            app.setDataSensitivity(DataSensitivity.INTERNO);
            app.setUserCount(50);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P2);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.triggeredRules()).noneMatch(r -> "R3".equals(r.getRuleCode()));
        }
    }

    @Nested
    @DisplayName("Precedência: R1 sobre R3")
    class PrecedenceTests {

        @Test
        @DisplayName("R1 tem precedência sobre R3: se R1 for acionada, R3 não pode forçar P4")
        void r1ShouldTakePrecedenceOverR3() {
            // Cenário sintético onde condições de R1 são satisfeitas
            Application app = createBaseApplication();
            app.setInternetExposed(true);
            app.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
            app.setCriticalVulnerabilities(2);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P1);
            assertThat(result.triggeredRules()).anyMatch(r -> "R1".equals(r.getRuleCode()));
            assertThat(result.triggeredRules()).noneMatch(r -> "R3".equals(r.getRuleCode()));
        }
    }

    @Nested
    @DisplayName("Regra R4 – Dívida técnica")
    class RuleR4Tests {

        @Test
        @DisplayName("Deve acionar R4 e gerar alerta de dívida técnica quando totalVulnerabilities >= 15")
        void shouldTriggerR4WhenTotalVulnerabilitiesAtLeast15() {
            Application app = createBaseApplication();
            app.setTotalVulnerabilities(15);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P2);

            assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2); // Não altera prioridade
            assertThat(result.technicalDebtAlert()).isTrue();
            assertThat(result.triggeredRules()).hasSize(1);

            AssessmentRule rule = result.triggeredRules().getFirst();
            assertThat(rule.getRuleCode()).isEqualTo("R4");
            assertThat(rule.getEffect()).isEqualTo("TECHNICAL_DEBT_ALERT");
            assertThat(rule.getDescription()).contains("Dívida técnica");
        }

        @Test
        @DisplayName("Não deve acionar R4 quando totalVulnerabilities < 15")
        void shouldNotTriggerR4WhenTotalVulnerabilitiesLessThan15() {
            Application app = createBaseApplication();
            app.setTotalVulnerabilities(14);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P2);

            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.technicalDebtAlert()).isFalse();
            assertThat(result.triggeredRules()).noneMatch(r -> "R4".equals(r.getRuleCode()));
        }
    }

    @Nested
    @DisplayName("Combinação de Regras e Preservação de Estado")
    class CombinedRulesTests {

        @Test
        @DisplayName("Deve acionar R2 e R4 conjuntamente: elevar prioridade e marcar alerta de dívida técnica")
        void shouldTriggerBothR2AndR4() {
            Application app = createBaseApplication();
            app.setBusinessCriticality(BusinessCriticality.VITAL);
            app.setDaysSinceLastAudit(240);
            app.setTotalVulnerabilities(18);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P3);

            assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P3);
            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P2);
            assertThat(result.technicalDebtAlert()).isTrue();
            assertThat(result.triggeredRules()).hasSize(2);
            assertThat(result.triggeredRules()).extracting(AssessmentRule::getRuleCode)
                .containsExactly("R2", "R4");
        }

        @Test
        @DisplayName("Deve acionar R1, R2 e R4: R1 força P1, R2 eleva P1 (permanece P1), R4 gera alerta")
        void shouldTriggerR1R2AndR4Together() {
            Application app = createBaseApplication();
            app.setInternetExposed(true);
            app.setDataSensitivity(DataSensitivity.RESTRITO_LGPD);
            app.setCriticalVulnerabilities(3);
            app.setBusinessCriticality(BusinessCriticality.VITAL);
            app.setDaysSinceLastAudit(200);
            app.setTotalVulnerabilities(20);

            RuleEvaluationResult result = ruleEngineService.evaluateRules(app, PriorityLevel.P4);

            assertThat(result.initialPriority()).isEqualTo(PriorityLevel.P4);
            assertThat(result.finalPriority()).isEqualTo(PriorityLevel.P1);
            assertThat(result.technicalDebtAlert()).isTrue();
            assertThat(result.triggeredRules()).extracting(AssessmentRule::getRuleCode)
                .containsExactly("R1", "R2", "R4");
        }

        @Test
        @DisplayName("Deve lançar IllegalArgumentException para entradas nulas")
        void shouldThrowExceptionForNullInputs() {
            Application app = createBaseApplication();

            assertThatThrownBy(() -> ruleEngineService.evaluateRules(null, PriorityLevel.P1))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Aplicação não pode ser nula");

            assertThatThrownBy(() -> ruleEngineService.evaluateRules(app, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Prioridade inicial não pode ser nula");
        }
    }
}
