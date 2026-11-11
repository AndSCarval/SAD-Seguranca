package br.com.sadseguranca.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.sadseguranca.entity.Application;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {
    Optional<Application> findByCode(String code);
    boolean existsByCode(String code);
}
