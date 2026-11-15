package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ApplicationRequest(
    @NotBlank(message = "O código da aplicação é obrigatório")
    @Size(max = 30, message = "O código deve ter no máximo 30 caracteres")
    String code,

    @NotBlank(message = "O nome da aplicação é obrigatório")
    @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres")
    String name,

    @Size(max = 100, message = "A categoria deve ter no máximo 100 caracteres")
    String category,

    BusinessCriticality businessCriticality,

    DataSensitivity dataSensitivity,

    @NotNull(message = "A indicação de exposição à Internet é obrigatória")
    Boolean internetExposed,

    @NotNull(message = "A quantidade de vulnerabilidades críticas é obrigatória")
    @Min(value = 0, message = "A quantidade de vulnerabilidades críticas não pode ser negativa")
    Integer criticalVulnerabilities,

    @NotNull(message = "A quantidade de vulnerabilidades totais é obrigatória")
    @Min(value = 0, message = "A quantidade de vulnerabilidades totais não pode ser negativa")
    Integer totalVulnerabilities,

    @NotNull(message = "O histórico de incidentes é obrigatório")
    @Min(value = 0, message = "O histórico de incidentes não pode ser negativo")
    Integer incidentHistory,

    @NotNull(message = "Os dias desde a última auditoria são obrigatórios")
    @Min(value = 0, message = "Os dias desde a última auditoria não podem ser negativos")
    Integer daysSinceLastAudit,

    @NotNull(message = "A quantidade de usuários é obrigatória")
    @Min(value = 0, message = "A quantidade de usuários não pode ser negativa")
    Integer userCount
) {}
