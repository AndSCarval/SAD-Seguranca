package br.com.sadseguranca.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.AssessmentRule;

public interface AssessmentRuleRepository extends JpaRepository<AssessmentRule, UUID> {
    List<AssessmentRule> findByAssessmentId(UUID assessmentId);
}
