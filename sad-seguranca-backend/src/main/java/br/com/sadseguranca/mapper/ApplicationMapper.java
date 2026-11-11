package br.com.sadseguranca.mapper;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.entity.Application;
import org.springframework.stereotype.Component;

@Component
public class ApplicationMapper {

    public ApplicationDto toDto(Application entity) {
        if (entity == null) {
            return null;
        }
        return new ApplicationDto(
            entity.getId(),
            entity.getCode(),
            entity.getName(),
            entity.getCategory(),
            entity.getBusinessCriticality(),
            entity.getDataSensitivity(),
            entity.getInternetExposed(),
            entity.getCriticalVulnerabilities(),
            entity.getTotalVulnerabilities(),
            entity.getIncidentHistory(),
            entity.getDaysSinceLastAudit(),
            entity.getUserCount(),
            entity.getActive()
        );
    }
}
