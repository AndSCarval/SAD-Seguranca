package br.com.sadseguranca.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Objects;
import java.util.UUID;

@Entity
@Table(
    name = "risk_rules",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_risk_rules_version_code", columnNames = {"methodology_version_id", "code"})
    }
)
public class RiskRule {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "methodology_version_id", nullable = false)
    private MethodologyVersion methodologyVersion;

    @NotBlank
    @Size(max = 20)
    @Column(name = "code", nullable = false, length = 20)
    private String code;

    @NotBlank
    @Size(max = 100)
    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @NotNull
    @Column(name = "active", nullable = false)
    private Boolean active = true;

    public RiskRule() {
    }

    public RiskRule(UUID id, MethodologyVersion methodologyVersion, String code, String name, String description, Boolean active) {
        this.id = id;
        this.methodologyVersion = methodologyVersion;
        this.code = code;
        this.name = name;
        this.description = description;
        this.active = active != null ? active : true;
    }

    @PrePersist
    public void prePersist() {
        if (this.active == null) {
            this.active = true;
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public MethodologyVersion getMethodologyVersion() {
        return methodologyVersion;
    }

    public void setMethodologyVersion(MethodologyVersion methodologyVersion) {
        this.methodologyVersion = methodologyVersion;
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

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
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
        RiskRule riskRule = (RiskRule) o;
        return Objects.equals(id, riskRule.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
