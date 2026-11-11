package br.com.sadseguranca.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.Cluster;

public interface ClusterRepository extends JpaRepository<Cluster, UUID> {
    Optional<Cluster> findByCode(String code);
}
