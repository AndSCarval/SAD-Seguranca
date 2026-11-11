package br.com.sadseguranca.entity;

import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "assessment_indicators")
public class AssessmentIndicator {

    @Id
    @Column(name = "assessment_id", nullable = false)
    private UUID assessmentId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "assessment_id")
    private RiskAssessment assessment;

    @NotNull
    @Min(0)
    @Column(name = "critical_vulnerabilities", nullable = false)
    private Integer criticalVulnerabilities = 0;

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

    public AssessmentIndicator() {
    }

    public UUID getAssessmentId() {
        return assessmentId;
    }

    public void setAssessmentId(UUID assessmentId) {
        this.assessmentId = assessmentId;
    }

    public RiskAssessment getAssessment() {
        return assessment;
    }

    public void setAssessment(RiskAssessment assessment) {
        this.assessment = assessment;
        if (assessment != null) {
            this.assessmentId = assessment.getId();
        }
    }

    public Integer getCriticalVulnerabilities() {
        return criticalVulnerabilities;
    }

    public void setCriticalVulnerabilities(Integer criticalVulnerabilities) {
        this.criticalVulnerabilities = criticalVulnerabilities;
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

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        AssessmentIndicator that = (AssessmentIndicator) o;
        return Objects.equals(assessmentId, that.assessmentId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(assessmentId);
    }
}
