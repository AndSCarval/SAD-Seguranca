package br.com.sadseguranca.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.sadseguranca.entity.RiskWeight;

public interface RiskWeightRepository extends JpaRepository<RiskWeight, UUID> {
    List<RiskWeight> findByMethodologyVersionId(UUID methodologyVersionId);
    Optional<RiskWeight> findByMethodologyVersionIdAndIndicatorCode(UUID methodologyVersionId, String indicatorCode);

    @Query("SELECT COALESCE(SUM(rw.weight), 0) FROM RiskWeight rw WHERE rw.methodologyVersion.id = :versionId")
    BigDecimal sumWeightsByMethodologyVersionId(@Param("versionId") UUID versionId);
}
