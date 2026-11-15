package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.AssessmentCriterionDto;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.entity.AssessmentIndicator;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.PriorityLevel;
import br.com.sadseguranca.exception.BusinessException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@Service
public class RiskCalculationService {

    public static final BigDecimal P1_THRESHOLD = new BigDecimal("75.0");
    public static final BigDecimal P2_THRESHOLD = new BigDecimal("55.0");
    public static final BigDecimal P3_THRESHOLD = new BigDecimal("35.0");

    /**
     * Normaliza a quantidade de vulnerabilidades críticas: min(valor / 5, 1.0).
     */
    public BigDecimal normalizeCriticalVulnerabilities(Integer value) {
        if (value == null || value <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal normalized = BigDecimal.valueOf(value).divide(BigDecimal.valueOf(5), 6, RoundingMode.HALF_UP);
        return normalized.min(BigDecimal.ONE);
    }

    /**
     * Normaliza a criticidade do negócio: VITAL = 1.0, ALTA = 0.75, MEDIA = 0.5, BAIXA = 0.25.
     */
    public BigDecimal normalizeBusinessCriticality(BusinessCriticality value) {
        if (value == null) {
            return BigDecimal.ZERO;
        }
        return switch (value) {
            case VITAL -> BigDecimal.valueOf(1.0);
            case ALTA -> BigDecimal.valueOf(0.75);
            case MEDIA -> BigDecimal.valueOf(0.5);
            case BAIXA -> BigDecimal.valueOf(0.25);
        };
    }

    /**
     * Normaliza a sensibilidade dos dados: RESTRITO_LGPD = 1.0, CONFIDENCIAL = 0.75, INTERNO = 0.5, PUBLICO = 0.25.
     */
    public BigDecimal normalizeDataSensitivity(DataSensitivity value) {
        if (value == null) {
            return BigDecimal.ZERO;
        }
        return switch (value) {
            case RESTRITO_LGPD -> BigDecimal.valueOf(1.0);
            case CONFIDENCIAL -> BigDecimal.valueOf(0.75);
            case INTERNO -> BigDecimal.valueOf(0.5);
            case PUBLICO -> BigDecimal.valueOf(0.25);
        };
    }

    /**
     * Normaliza a exposição à internet: true = 1.0, false = 0.0.
     */
    public BigDecimal normalizeInternetExposed(Boolean value) {
        return Boolean.TRUE.equals(value) ? BigDecimal.ONE : BigDecimal.ZERO;
    }

    /**
     * Normaliza o total de vulnerabilidades: min(valor / 25, 1.0).
     */
    public BigDecimal normalizeTotalVulnerabilities(Integer value) {
        if (value == null || value <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal normalized = BigDecimal.valueOf(value).divide(BigDecimal.valueOf(25), 6, RoundingMode.HALF_UP);
        return normalized.min(BigDecimal.ONE);
    }

    /**
     * Normaliza o histórico de incidentes: min(valor / 4, 1.0).
     */
    public BigDecimal normalizeIncidentHistory(Integer value) {
        if (value == null || value <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal normalized = BigDecimal.valueOf(value).divide(BigDecimal.valueOf(4), 6, RoundingMode.HALF_UP);
        return normalized.min(BigDecimal.ONE);
    }

    /**
     * Normaliza os dias desde a última auditoria: min(valor / 365, 1.0).
     */
    public BigDecimal normalizeDaysSinceLastAudit(Integer value) {
        if (value == null || value <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal normalized = BigDecimal.valueOf(value).divide(BigDecimal.valueOf(365), 6, RoundingMode.HALF_UP);
        return normalized.min(BigDecimal.ONE);
    }

    /**
     * Normaliza a contagem de usuários:
     * >= 50000 = 1.0; >= 10000 = 0.75; >= 1000 = 0.5; >= 100 = 0.25; abaixo de 100 = 0.1.
     */
    public BigDecimal normalizeUserCount(Integer value) {
        if (value == null || value < 100) {
            return BigDecimal.valueOf(0.1);
        }
        if (value >= 50000) {
            return BigDecimal.valueOf(1.0);
        } else if (value >= 10000) {
            return BigDecimal.valueOf(0.75);
        } else if (value >= 1000) {
            return BigDecimal.valueOf(0.5);
        } else {
            return BigDecimal.valueOf(0.25);
        }
    }

    /**
     * Calcula o RPI (Risk Priority Index):
     * Soma ponderada dos indicadores normalizados multiplicado por 100, limitado entre 0 e 100,
     * arredondado para uma casa decimal (RoundingMode.HALF_UP).
     */
    public BigDecimal calculateRpi(Application application, Map<String, BigDecimal> weights) {
        if (application == null) {
            throw new IllegalArgumentException("A aplicação não pode ser nula para cálculo do RPI.");
        }
        if (weights == null || weights.isEmpty()) {
            throw new BusinessException("Os pesos da metodologia não foram fornecidos para cálculo do RPI.");
        }

        BigDecimal normCritical = normalizeCriticalVulnerabilities(application.getCriticalVulnerabilities());
        BigDecimal normBusinessCrit = normalizeBusinessCriticality(application.getBusinessCriticality());
        BigDecimal normDataSens = normalizeDataSensitivity(application.getDataSensitivity());
        BigDecimal normInternet = normalizeInternetExposed(application.getInternetExposed());
        BigDecimal normTotalVulns = normalizeTotalVulnerabilities(application.getTotalVulnerabilities());
        BigDecimal normIncidents = normalizeIncidentHistory(application.getIncidentHistory());
        BigDecimal normAuditDays = normalizeDaysSinceLastAudit(application.getDaysSinceLastAudit());
        BigDecimal normUsers = normalizeUserCount(application.getUserCount());

        BigDecimal weightCritical = getWeight(weights, "critical_vulnerabilities", "criticalVulnerabilities");
        BigDecimal weightBusinessCrit = getWeight(weights, "business_criticality", "businessCriticality");
        BigDecimal weightDataSens = getWeight(weights, "data_sensitivity", "dataSensitivity");
        BigDecimal weightInternet = getWeight(weights, "internet_exposure", "internet_exposed", "internetExposed");
        BigDecimal weightTotalVulns = getWeight(weights, "total_vulnerabilities", "totalVulnerabilities");
        BigDecimal weightIncidents = getWeight(weights, "incident_history", "incidentHistory");
        BigDecimal weightAuditDays = getWeight(weights, "days_since_last_audit", "daysSinceLastAudit");
        BigDecimal weightUsers = getWeight(weights, "user_count", "userCount");

        BigDecimal weightedSum = normCritical.multiply(weightCritical)
            .add(normBusinessCrit.multiply(weightBusinessCrit))
            .add(normDataSens.multiply(weightDataSens))
            .add(normInternet.multiply(weightInternet))
            .add(normTotalVulns.multiply(weightTotalVulns))
            .add(normIncidents.multiply(weightIncidents))
            .add(normAuditDays.multiply(weightAuditDays))
            .add(normUsers.multiply(weightUsers));

        BigDecimal rpi = weightedSum.multiply(BigDecimal.valueOf(100));

        // Limita ao intervalo [0.0, 100.0]
        if (rpi.compareTo(BigDecimal.ZERO) < 0) {
            rpi = BigDecimal.ZERO;
        } else if (rpi.compareTo(BigDecimal.valueOf(100)) > 0) {
            rpi = BigDecimal.valueOf(100);
        }

        return rpi.setScale(1, RoundingMode.HALF_UP);
    }

    /**
     * Constrói o detalhamento dos 8 critérios oficiais da avaliação utilizando exclusivamente
     * os indicadores do snapshot (AssessmentIndicator) e os pesos da metodologia vinculada à avaliação.
     * Mantém 4 casas decimais em cada contribuição individual para preservar coerência com o RPI oficial
     * ao somar e arredondar para 1 casa decimal.
     */
    public List<AssessmentCriterionDto> buildCriteriaBreakdown(AssessmentIndicator indicators, Map<String, BigDecimal> weights) {
        if (indicators == null || weights == null || weights.isEmpty()) {
            return List.of();
        }

        BigDecimal weightCritical = findWeight(weights, "critical_vulnerabilities", "criticalVulnerabilities");
        BigDecimal weightBusinessCrit = findWeight(weights, "business_criticality", "businessCriticality");
        BigDecimal weightDataSens = findWeight(weights, "data_sensitivity", "dataSensitivity");
        BigDecimal weightInternet = findWeight(weights, "internet_exposure", "internet_exposed", "internetExposed");
        BigDecimal weightTotalVulns = findWeight(weights, "total_vulnerabilities", "totalVulnerabilities");
        BigDecimal weightIncidents = findWeight(weights, "incident_history", "incidentHistory");
        BigDecimal weightAuditDays = findWeight(weights, "days_since_last_audit", "daysSinceLastAudit");
        BigDecimal weightUsers = findWeight(weights, "user_count", "userCount");

        if (weightCritical == null || weightBusinessCrit == null || weightDataSens == null || weightInternet == null
            || weightTotalVulns == null || weightIncidents == null || weightAuditDays == null || weightUsers == null) {
            return List.of();
        }

        return List.of(
            buildCriterion(
                "critical_vulnerabilities",
                indicators.getCriticalVulnerabilities(),
                normalizeCriticalVulnerabilities(indicators.getCriticalVulnerabilities()),
                weightCritical
            ),
            buildCriterion(
                "business_criticality",
                indicators.getBusinessCriticality(),
                normalizeBusinessCriticality(indicators.getBusinessCriticality()),
                weightBusinessCrit
            ),
            buildCriterion(
                "data_sensitivity",
                indicators.getDataSensitivity(),
                normalizeDataSensitivity(indicators.getDataSensitivity()),
                weightDataSens
            ),
            buildCriterion(
                "internet_exposure",
                indicators.getInternetExposed(),
                normalizeInternetExposed(indicators.getInternetExposed()),
                weightInternet
            ),
            buildCriterion(
                "total_vulnerabilities",
                indicators.getTotalVulnerabilities(),
                normalizeTotalVulnerabilities(indicators.getTotalVulnerabilities()),
                weightTotalVulns
            ),
            buildCriterion(
                "incident_history",
                indicators.getIncidentHistory(),
                normalizeIncidentHistory(indicators.getIncidentHistory()),
                weightIncidents
            ),
            buildCriterion(
                "days_since_last_audit",
                indicators.getDaysSinceLastAudit(),
                normalizeDaysSinceLastAudit(indicators.getDaysSinceLastAudit()),
                weightAuditDays
            ),
            buildCriterion(
                "user_count",
                indicators.getUserCount(),
                normalizeUserCount(indicators.getUserCount()),
                weightUsers
            )
        );
    }

    private AssessmentCriterionDto buildCriterion(String indicatorCode,
                                                  Object observedRawValue,
                                                  BigDecimal normalizedValue,
                                                  BigDecimal weight) {
        String observedValue = observedRawValue != null ? String.valueOf(observedRawValue) : "";
        BigDecimal contributionPoints = normalizedValue
            .multiply(weight)
            .multiply(BigDecimal.valueOf(100))
            .setScale(4, RoundingMode.HALF_UP);

        return new AssessmentCriterionDto(
            indicatorCode,
            observedValue,
            normalizedValue,
            weight,
            contributionPoints
        );
    }

    /**
     * Classifica a prioridade de risco com base no RPI:
     * - P1: RPI >= 75.0
     * - P2: RPI >= 55.0 e < 75.0
     * - P3: RPI >= 35.0 e < 55.0
     * - P4: RPI < 35.0
     */
    public PriorityLevel classifyPriority(BigDecimal rpi) {
        if (rpi == null) {
            throw new IllegalArgumentException("O score RPI não pode ser nulo para classificação de prioridade.");
        }
        if (rpi.compareTo(P1_THRESHOLD) >= 0) {
            return PriorityLevel.P1;
        } else if (rpi.compareTo(P2_THRESHOLD) >= 0) {
            return PriorityLevel.P2;
        } else if (rpi.compareTo(P3_THRESHOLD) >= 0) {
            return PriorityLevel.P3;
        } else {
            return PriorityLevel.P4;
        }
    }

    private BigDecimal findWeight(Map<String, BigDecimal> weights, String... keys) {
        for (String key : keys) {
            BigDecimal w = weights.get(key);
            if (w != null) {
                return w;
            }
        }
        return null;
    }

    private BigDecimal getWeight(Map<String, BigDecimal> weights, String... keys) {
        BigDecimal weight = findWeight(weights, keys);
        if (weight != null) {
            return weight;
        }
        throw new BusinessException("Peso não configurado na metodologia para o indicador: " + keys[0]);
    }
}
