package br.com.sadseguranca.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(
    name = "risk_weights",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_risk_weights_version_indicator", columnNames = {"methodology_version_id", "indicator_code"})
    }
)
public class RiskWeight {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "methodology_version_id", nullable = false)
    private MethodologyVersion methodologyVersion;

    @NotBlank
    @Size(max = 50)
    @Column(name = "indicator_code", nullable = false, length = 50)
    private String indicatorCode;

    @NotNull
    @DecimalMin("0.0000")
    @Column(name = "weight", nullable = false, precision = 5, scale = 4)
    private BigDecimal weight;

    public RiskWeight() {
    }

    public RiskWeight(UUID id, MethodologyVersion methodologyVersion, String indicatorCode, BigDecimal weight) {
        this.id = id;
        this.methodologyVersion = methodologyVersion;
        this.indicatorCode = indicatorCode;
        this.weight = weight;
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

    public String getIndicatorCode() {
        return indicatorCode;
    }

    public void setIndicatorCode(String indicatorCode) {
        this.indicatorCode = indicatorCode;
    }

    public BigDecimal getWeight() {
        return weight;
    }

    public void setWeight(BigDecimal weight) {
        this.weight = weight;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        RiskWeight that = (RiskWeight) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
