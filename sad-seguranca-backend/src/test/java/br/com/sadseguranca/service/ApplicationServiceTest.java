package br.com.sadseguranca.service;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.dto.ApplicationRequest;
import br.com.sadseguranca.entity.Application;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.exception.BusinessException;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.mapper.ApplicationMapper;
import br.com.sadseguranca.repository.ApplicationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Spy
    private ApplicationMapper applicationMapper;

    @InjectMocks
    private ApplicationService applicationService;

    private UUID sampleId;
    private Application sampleApplication;
    private ApplicationRequest sampleRequest;

    @BeforeEach
    void setUp() {
        sampleId = UUID.randomUUID();
        sampleApplication = new Application();
        sampleApplication.setId(sampleId);
        sampleApplication.setCode("APP-001");
        sampleApplication.setName("Portal Corporativo");
        sampleApplication.setCategory("Web");
        sampleApplication.setBusinessCriticality(BusinessCriticality.ALTA);
        sampleApplication.setDataSensitivity(DataSensitivity.CONFIDENCIAL);
        sampleApplication.setInternetExposed(true);
        sampleApplication.setCriticalVulnerabilities(2);
        sampleApplication.setTotalVulnerabilities(10);
        sampleApplication.setIncidentHistory(1);
        sampleApplication.setDaysSinceLastAudit(60);
        sampleApplication.setUserCount(500);
        sampleApplication.setActive(true);

        sampleRequest = new ApplicationRequest(
            "APP-001",
            "Portal Corporativo",
            "Web",
            BusinessCriticality.ALTA,
            DataSensitivity.CONFIDENCIAL,
            true,
            2,
            10,
            1,
            60,
            500
        );
    }

    @Test
    @DisplayName("Deve listar apenas aplicações ativas ordenadas por nome")
    void shouldListActiveApplications() {
        when(applicationRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(sampleApplication));

        List<ApplicationDto> result = applicationService.listActive();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).code()).isEqualTo("APP-001");
        assertThat(result.get(0).name()).isEqualTo("Portal Corporativo");
        verify(applicationRepository).findByActiveTrueOrderByNameAsc();
    }

    @Test
    @DisplayName("Deve buscar aplicação ativa por ID com sucesso")
    void shouldFindByIdWhenActive() {
        when(applicationRepository.findByIdAndActiveTrue(sampleId)).thenReturn(Optional.of(sampleApplication));

        ApplicationDto result = applicationService.findById(sampleId);

        assertThat(result).isNotNull();
        assertThat(result.id()).isEqualTo(sampleId);
        assertThat(result.code()).isEqualTo("APP-001");
        verify(applicationRepository).findByIdAndActiveTrue(sampleId);
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException quando aplicação não existir ou estiver inativa")
    void shouldThrowNotFoundWhenApplicationDoesNotExist() {
        when(applicationRepository.findByIdAndActiveTrue(sampleId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> applicationService.findById(sampleId))
            .isInstanceOf(ResourceNotFoundException.class)
            .hasMessageContaining("Aplicação não encontrada para o ID");
    }

    @Test
    @DisplayName("Deve cadastrar aplicação com sucesso quando o código for único")
    void shouldCreateApplicationSuccessfully() {
        when(applicationRepository.existsByCode("APP-001")).thenReturn(false);
        when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> {
            Application toSave = invocation.getArgument(0);
            toSave.setId(sampleId);
            return toSave;
        });

        ApplicationDto created = applicationService.create(sampleRequest);

        assertThat(created).isNotNull();
        assertThat(created.id()).isEqualTo(sampleId);
        assertThat(created.code()).isEqualTo("APP-001");
        assertThat(created.active()).isTrue();
        verify(applicationRepository).save(any(Application.class));
    }

    @Test
    @DisplayName("Deve lançar BusinessException ao tentar cadastrar código já existente")
    void shouldThrowBusinessExceptionWhenCreatingDuplicateCode() {
        when(applicationRepository.existsByCode("APP-001")).thenReturn(true);

        assertThatThrownBy(() -> applicationService.create(sampleRequest))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("Já existe uma aplicação cadastrada com o código 'APP-001'");
    }

    @Test
    @DisplayName("Deve lançar BusinessException ao cadastrar aplicação com vulnerabilidades críticas maiores que o total")
    void shouldThrowBusinessExceptionWhenCreatingWithCriticalGreaterThanTotal() {
        ApplicationRequest invalidRequest = new ApplicationRequest(
            "APP-INV-01",
            "Sistema Inválido",
            "Web",
            BusinessCriticality.ALTA,
            DataSensitivity.CONFIDENCIAL,
            true,
            6,
            4,
            0,
            30,
            100
        );

        assertThatThrownBy(() -> applicationService.create(invalidRequest))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("A quantidade de vulnerabilidades críticas não pode ser superior à quantidade total de vulnerabilidades.");
    }

    @Test
    @DisplayName("Deve atualizar aplicação com sucesso quando os dados forem válidos")
    void shouldUpdateApplicationSuccessfully() {
        when(applicationRepository.findByIdAndActiveTrue(sampleId)).thenReturn(Optional.of(sampleApplication));
        when(applicationRepository.existsByCodeAndIdNot("APP-002", sampleId)).thenReturn(false);
        when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ApplicationRequest updateRequest = new ApplicationRequest(
            "APP-002",
            "Portal Atualizado",
            "ERP",
            BusinessCriticality.VITAL,
            DataSensitivity.RESTRITO_LGPD,
            false,
            0,
            2,
            0,
            10,
            1500
        );

        ApplicationDto updated = applicationService.update(sampleId, updateRequest);

        assertThat(updated.code()).isEqualTo("APP-002");
        assertThat(updated.name()).isEqualTo("Portal Atualizado");
        assertThat(updated.businessCriticality()).isEqualTo(BusinessCriticality.VITAL);
        verify(applicationRepository).save(sampleApplication);
    }

    @Test
    @DisplayName("Deve lançar BusinessException ao atualizar com código já utilizado por outra aplicação")
    void shouldThrowBusinessExceptionWhenUpdatingToDuplicateCode() {
        when(applicationRepository.findByIdAndActiveTrue(sampleId)).thenReturn(Optional.of(sampleApplication));
        when(applicationRepository.existsByCodeAndIdNot("APP-DUPLICADO", sampleId)).thenReturn(true);

        ApplicationRequest updateRequest = new ApplicationRequest(
            "APP-DUPLICADO",
            "Nome",
            "Web",
            BusinessCriticality.MEDIA,
            DataSensitivity.PUBLICO,
            false,
            0,
            0,
            0,
            0,
            10
        );

        assertThatThrownBy(() -> applicationService.update(sampleId, updateRequest))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("Já existe outra aplicação cadastrada com o código 'APP-DUPLICADO'");
    }

    @Test
    @DisplayName("Deve lançar BusinessException ao atualizar aplicação com vulnerabilidades críticas maiores que o total")
    void shouldThrowBusinessExceptionWhenUpdatingWithCriticalGreaterThanTotal() {
        ApplicationRequest invalidUpdateRequest = new ApplicationRequest(
            "APP-001",
            "Portal Corporativo",
            "Web",
            BusinessCriticality.ALTA,
            DataSensitivity.CONFIDENCIAL,
            true,
            8,
            5,
            1,
            60,
            500
        );

        assertThatThrownBy(() -> applicationService.update(sampleId, invalidUpdateRequest))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("A quantidade de vulnerabilidades críticas não pode ser superior à quantidade total de vulnerabilidades.");
    }

    @Test
    @DisplayName("Deve realizar exclusão lógica da aplicação alterando active para false")
    void shouldPerformLogicalDelete() {
        when(applicationRepository.findByIdAndActiveTrue(sampleId)).thenReturn(Optional.of(sampleApplication));

        applicationService.delete(sampleId);

        assertThat(sampleApplication.getActive()).isFalse();
        verify(applicationRepository).save(sampleApplication);
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException ao tentar excluir aplicação inexistente ou já inativa")
    void shouldThrowNotFoundWhenDeletingNonExistentApplication() {
        when(applicationRepository.findByIdAndActiveTrue(sampleId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> applicationService.delete(sampleId))
            .isInstanceOf(ResourceNotFoundException.class)
            .hasMessageContaining("Aplicação não encontrada para o ID");
    }
}
