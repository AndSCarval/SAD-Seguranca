package br.com.sadseguranca.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.RiskRule;

public interface RiskRuleRepository extends JpaRepository<RiskRule, UUID> {
    List<RiskRule> findByMethodologyVersionId(UUID methodologyVersionId);
    Optional<RiskRule> findByMethodologyVersionIdAndCode(UUID methodologyVersionId, String code);
}
