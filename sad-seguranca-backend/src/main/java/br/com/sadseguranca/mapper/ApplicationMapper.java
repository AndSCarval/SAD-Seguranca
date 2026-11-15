package br.com.sadseguranca.mapper;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.dto.ApplicationRequest;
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

    public Application toEntity(ApplicationRequest request) {
        if (request == null) {
            return null;
        }

        Application entity = new Application();
        entity.setCode(request.code());
        entity.setName(request.name());
        entity.setCategory(request.category());
        entity.setBusinessCriticality(request.businessCriticality());
        entity.setDataSensitivity(request.dataSensitivity());
        entity.setInternetExposed(request.internetExposed());
        entity.setCriticalVulnerabilities(request.criticalVulnerabilities());
        entity.setTotalVulnerabilities(request.totalVulnerabilities());
        entity.setIncidentHistory(request.incidentHistory());
        entity.setDaysSinceLastAudit(request.daysSinceLastAudit());
        entity.setUserCount(request.userCount());
        entity.setActive(true);

        return entity;
    }

    public void updateEntityFromRequest(Application entity, ApplicationRequest request) {
        if (entity == null || request == null) {
            return;
        }

        entity.setCode(request.code());
        entity.setName(request.name());
        entity.setCategory(request.category());
        entity.setBusinessCriticality(request.businessCriticality());
        entity.setDataSensitivity(request.dataSensitivity());
        entity.setInternetExposed(request.internetExposed());
        entity.setCriticalVulnerabilities(request.criticalVulnerabilities());
        entity.setTotalVulnerabilities(request.totalVulnerabilities());
        entity.setIncidentHistory(request.incidentHistory());
        entity.setDaysSinceLastAudit(request.daysSinceLastAudit());
        entity.setUserCount(request.userCount());
        // id, createdAt, updatedAt e active são preservados
    }
}
