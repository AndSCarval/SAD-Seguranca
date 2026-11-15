package br.com.sadseguranca.entity;

import br.com.sadseguranca.enums.PriorityLevel;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "risk_assessments")
public class RiskAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assessed_by")
    private User assessedBy;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "methodology_version_id", nullable = false)
    private MethodologyVersion methodologyVersion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cluster_id")
    private Cluster cluster;

    @NotNull
    @DecimalMin("0.0")
    @DecimalMax("100.0")
    @Column(name = "rpi_score", nullable = false, precision = 5, scale = 1)
    private BigDecimal rpiScore;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "initial_priority", nullable = false, length = 2)
    private PriorityLevel initialPriority;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 2)
    private PriorityLevel priority;

    @NotNull
    @Column(name = "technical_debt_alert", nullable = false)
    private Boolean technicalDebtAlert = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @OneToOne(mappedBy = "assessment", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private AssessmentIndicator indicators;

    @OneToMany(mappedBy = "assessment", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<AssessmentRule> rules = new ArrayList<>();

    public RiskAssessment() {
    }

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.initialPriority == null) {
            this.initialPriority = this.priority;
        }
        if (this.technicalDebtAlert == null) {
            this.technicalDebtAlert = false;
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Application getApplication() {
        return application;
    }

    public void setApplication(Application application) {
        this.application = application;
    }

    public User getAssessedBy() {
        return assessedBy;
    }

    public void setAssessedBy(User assessedBy) {
        this.assessedBy = assessedBy;
    }

    public MethodologyVersion getMethodologyVersion() {
        return methodologyVersion;
    }

    public void setMethodologyVersion(MethodologyVersion methodologyVersion) {
        this.methodologyVersion = methodologyVersion;
    }

    public Cluster getCluster() {
        return cluster;
    }

    public void setCluster(Cluster cluster) {
        this.cluster = cluster;
    }

    public BigDecimal getRpiScore() {
        return rpiScore;
    }

    public void setRpiScore(BigDecimal rpiScore) {
        this.rpiScore = rpiScore;
    }

    public PriorityLevel getInitialPriority() {
        return initialPriority;
    }

    public void setInitialPriority(PriorityLevel initialPriority) {
        this.initialPriority = initialPriority;
    }

    public PriorityLevel getPriority() {
        return priority;
    }

    public void setPriority(PriorityLevel priority) {
        this.priority = priority;
    }

    public Boolean getTechnicalDebtAlert() {
        return technicalDebtAlert;
    }

    public void setTechnicalDebtAlert(Boolean technicalDebtAlert) {
        this.technicalDebtAlert = technicalDebtAlert;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public AssessmentIndicator getIndicators() {
        return indicators;
    }

    public void setIndicators(AssessmentIndicator indicators) {
        this.indicators = indicators;
        if (indicators != null) {
            indicators.setAssessment(this);
        }
    }

    public List<AssessmentRule> getRules() {
        return rules;
    }

    public void setRules(List<AssessmentRule> rules) {
        this.rules = rules;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        RiskAssessment that = (RiskAssessment) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
