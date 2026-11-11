package br.com.sadseguranca.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.Simulation;

public interface SimulationRepository extends JpaRepository<Simulation, UUID> {
    List<Simulation> findByApplicationIdOrderByCreatedAtDesc(UUID applicationId);
    List<Simulation> findByUserIdOrderByCreatedAtDesc(UUID userId);
}
