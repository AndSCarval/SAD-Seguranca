package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.dto.ApplicationRequest;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.exception.BusinessException;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.mapper.ApplicationMapper;
import br.com.sadseguranca.repository.ApplicationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationMapper applicationMapper;

    public ApplicationService(ApplicationRepository applicationRepository,
                              ApplicationMapper applicationMapper) {
        this.applicationRepository = applicationRepository;
        this.applicationMapper = applicationMapper;
    }

    public List<ApplicationDto> listActive() {
        return applicationRepository.findByActiveTrueOrderByNameAsc()
            .stream()
            .map(applicationMapper::toDto)
            .toList();
    }

    public ApplicationDto findById(UUID id) {
        Application application = applicationRepository.findByIdAndActiveTrue(id)
            .orElseThrow(() -> new ResourceNotFoundException("Aplicação não encontrada para o ID: " + id));
        return applicationMapper.toDto(application);
    }

    @Transactional
    public ApplicationDto create(ApplicationRequest request) {
        validateVulnerabilitiesConsistency(request);

        if (applicationRepository.existsByCode(request.code())) {
            throw new BusinessException(
                String.format("Já existe uma aplicação cadastrada com o código '%s'.", request.code())
            );
        }

        Application application = applicationMapper.toEntity(request);
        Application saved = applicationRepository.save(application);
        return applicationMapper.toDto(saved);
    }

    @Transactional
    public ApplicationDto update(UUID id, ApplicationRequest request) {
        validateVulnerabilitiesConsistency(request);

        Application application = applicationRepository.findByIdAndActiveTrue(id)
            .orElseThrow(() -> new ResourceNotFoundException("Aplicação não encontrada para o ID: " + id));

        if (applicationRepository.existsByCodeAndIdNot(request.code(), id)) {
            throw new BusinessException(
                String.format("Já existe outra aplicação cadastrada com o código '%s'.", request.code())
            );
        }

        applicationMapper.updateEntityFromRequest(application, request);
        Application updated = applicationRepository.save(application);
        return applicationMapper.toDto(updated);
    }

    private void validateVulnerabilitiesConsistency(ApplicationRequest request) {
        if (request.criticalVulnerabilities() != null
            && request.totalVulnerabilities() != null
            && request.criticalVulnerabilities() > request.totalVulnerabilities()) {
            throw new BusinessException(
                "A quantidade de vulnerabilidades críticas não pode ser superior à quantidade total de vulnerabilidades."
            );
        }
    }

    @Transactional
    public void delete(UUID id) {
        Application application = applicationRepository.findByIdAndActiveTrue(id)
            .orElseThrow(() -> new ResourceNotFoundException("Aplicação não encontrada para o ID: " + id));

        application.setActive(false);
        applicationRepository.save(application);
    }
}
