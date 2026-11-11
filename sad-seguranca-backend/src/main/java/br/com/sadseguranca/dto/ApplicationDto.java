package br.com.sadseguranca.dto;

import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;

import java.util.UUID;

public record ApplicationDto(
    UUID id,
    String code,
    String name,
    String category,
    BusinessCriticality businessCriticality,
    DataSensitivity dataSensitivity,
    Boolean internetExposed,
    Integer criticalVulnerabilities,
    Integer totalVulnerabilities,
    Integer incidentHistory,
    Integer daysSinceLastAudit,
    Integer userCount,
    Boolean active
) {}
