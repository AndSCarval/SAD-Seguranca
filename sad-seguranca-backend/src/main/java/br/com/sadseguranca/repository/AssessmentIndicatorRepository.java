package br.com.sadseguranca.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.AssessmentIndicator;

public interface AssessmentIndicatorRepository extends JpaRepository<AssessmentIndicator, UUID> {
}
