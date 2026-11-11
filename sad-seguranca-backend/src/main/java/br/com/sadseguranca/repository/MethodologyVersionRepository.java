package br.com.sadseguranca.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.MethodologyVersion;

public interface MethodologyVersionRepository extends JpaRepository<MethodologyVersion, UUID> {
    Optional<MethodologyVersion> findByVersion(String version);
    Optional<MethodologyVersion> findFirstByActiveTrueOrderByCreatedAtDesc();
}
