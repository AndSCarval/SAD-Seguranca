package br.com.sadseguranca.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.RiskAssessment;

public interface RiskAssessmentRepository extends JpaRepository<RiskAssessment, UUID> {
    List<RiskAssessment> findByApplicationIdOrderByCreatedAtDesc(UUID applicationId);
    Optional<RiskAssessment> findFirstByApplicationIdOrderByCreatedAtDesc(UUID applicationId);
}
