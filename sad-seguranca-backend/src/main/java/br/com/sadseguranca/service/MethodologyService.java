package br.com.sadseguranca.service;

import br.com.sadseguranca.entity.MethodologyVersion;
import br.com.sadseguranca.entity.RiskWeight;
import br.com.sadseguranca.exception.BusinessException;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.repository.MethodologyVersionRepository;
import br.com.sadseguranca.repository.RiskWeightRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class MethodologyService {

    private static final BigDecimal EXPECTED_TOTAL_WEIGHT = new BigDecimal("1.0000");

    private final MethodologyVersionRepository methodologyVersionRepository;
    private final RiskWeightRepository riskWeightRepository;

    public MethodologyService(MethodologyVersionRepository methodologyVersionRepository,
                              RiskWeightRepository riskWeightRepository) {
        this.methodologyVersionRepository = methodologyVersionRepository;
        this.riskWeightRepository = riskWeightRepository;
    }

    public MethodologyVersion findById(UUID id) {
        return methodologyVersionRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Versao de metodologia nao encontrada para o ID: " + id));
    }

    public MethodologyVersion getActiveMethodologyVersion() {
        MethodologyVersion version = methodologyVersionRepository.findFirstByActiveTrueOrderByCreatedAtDesc()
            .orElseThrow(() -> new ResourceNotFoundException("Nenhuma versao ativa de metodologia foi encontrada."));

        validateMethodologyWeights(version.getId());
        return version;
    }

    public BigDecimal calculateTotalWeight(UUID methodologyVersionId) {
        List<RiskWeight> weights = riskWeightRepository.findByMethodologyVersionId(methodologyVersionId);
        return weights.stream()
            .map(RiskWeight::getWeight)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(4, RoundingMode.HALF_UP);
    }

    public void validateMethodologyWeights(UUID methodologyVersionId) {
        BigDecimal totalWeight = calculateTotalWeight(methodologyVersionId);
        if (totalWeight.compareTo(EXPECTED_TOTAL_WEIGHT) != 0) {
            throw new BusinessException(
                String.format("A soma dos pesos da versao da metodologia deve ser exatamente 1.0000. Soma atual: %s", totalWeight)
            );
        }
    }

    @Transactional
    public MethodologyVersion activateVersion(UUID methodologyVersionId) {
        validateMethodologyWeights(methodologyVersionId);

        MethodologyVersion version = findById(methodologyVersionId);
        version.setActive(true);
        return methodologyVersionRepository.save(version);
    }
}
