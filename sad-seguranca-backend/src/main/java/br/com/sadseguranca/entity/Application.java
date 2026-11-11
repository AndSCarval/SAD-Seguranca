package br.com.sadseguranca.entity;

import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "applications")
public class Application {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @NotBlank
    @Size(max = 30)
    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;

    @NotBlank
    @Size(max = 150)
    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Size(max = 100)
    @Column(name = "category", length = 100)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "business_criticality", length = 20)
    private BusinessCriticality businessCriticality;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_sensitivity", length = 30)
    private DataSensitivity dataSensitivity;

    @NotNull
    @Column(name = "internet_exposed", nullable = false)
    private Boolean internetExposed = false;

    @NotNull
    @Min(0)
    @Column(name = "critical_vulnerabilities", nullable = false)
    private Integer criticalVulnerabilities = 0;

    @NotNull
    @Min(0)
    @Column(name = "total_vulnerabilities", nullable = false)
    private Integer totalVulnerabilities = 0;

    @NotNull
    @Min(0)
    @Column(name = "incident_history", nullable = false)
    private Integer incidentHistory = 0;

    @NotNull
    @Min(0)
    @Column(name = "days_since_last_audit", nullable = false)
    private Integer daysSinceLastAudit = 0;

    @NotNull
    @Min(0)
    @Column(name = "user_count", nullable = false)
    private Integer userCount = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @NotNull
    @Column(name = "active", nullable = false)
    private Boolean active = true;

    public Application() {
    }

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.active == null) {
            this.active = true;
        }
        if (this.internetExposed == null) {
            this.internetExposed = false;
        }
        if (this.criticalVulnerabilities == null) {
            this.criticalVulnerabilities = 0;
        }
        if (this.totalVulnerabilities == null) {
            this.totalVulnerabilities = 0;
        }
        if (this.incidentHistory == null) {
            this.incidentHistory = 0;
        }
        if (this.daysSinceLastAudit == null) {
            this.daysSinceLastAudit = 0;
        }
        if (this.userCount == null) {
            this.userCount = 0;
        }
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public BusinessCriticality getBusinessCriticality() {
        return businessCriticality;
    }

    public void setBusinessCriticality(BusinessCriticality businessCriticality) {
        this.businessCriticality = businessCriticality;
    }

    public DataSensitivity getDataSensitivity() {
        return dataSensitivity;
    }

    public void setDataSensitivity(DataSensitivity dataSensitivity) {
        this.dataSensitivity = dataSensitivity;
    }

    public Boolean getInternetExposed() {
        return internetExposed;
    }

    public void setInternetExposed(Boolean internetExposed) {
        this.internetExposed = internetExposed;
    }

    public Integer getCriticalVulnerabilities() {
        return criticalVulnerabilities;
    }

    public void setCriticalVulnerabilities(Integer criticalVulnerabilities) {
        this.criticalVulnerabilities = criticalVulnerabilities;
    }

    public Integer getTotalVulnerabilities() {
        return totalVulnerabilities;
    }

    public void setTotalVulnerabilities(Integer totalVulnerabilities) {
        this.totalVulnerabilities = totalVulnerabilities;
    }

    public Integer getIncidentHistory() {
        return incidentHistory;
    }

    public void setIncidentHistory(Integer incidentHistory) {
        this.incidentHistory = incidentHistory;
    }

    public Integer getDaysSinceLastAudit() {
        return daysSinceLastAudit;
    }

    public void setDaysSinceLastAudit(Integer daysSinceLastAudit) {
        this.daysSinceLastAudit = daysSinceLastAudit;
    }

    public Integer getUserCount() {
        return userCount;
    }

    public void setUserCount(Integer userCount) {
        this.userCount = userCount;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Application that = (Application) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
