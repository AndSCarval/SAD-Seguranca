package br.com.sadseguranca.controller;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.dto.ApplicationRequest;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.exception.BusinessException;
import br.com.sadseguranca.exception.GlobalExceptionHandler;
import br.com.sadseguranca.exception.ResourceNotFoundException;
import br.com.sadseguranca.security.CustomUserDetailsService;
import br.com.sadseguranca.security.JwtService;
import br.com.sadseguranca.service.ApplicationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ApplicationController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class ApplicationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private ApplicationService applicationService;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private CustomUserDetailsService customUserDetailsService;

    @Test
    @DisplayName("GET /api/applications deve retornar 200 OK e lista de aplicações")
    void shouldReturnAllActiveApplications() throws Exception {
        UUID id = UUID.randomUUID();
        ApplicationDto dto = new ApplicationDto(
            id, "APP-001", "App Financeiro", "Core",
            BusinessCriticality.ALTA, DataSensitivity.CONFIDENCIAL,
            true, 1, 5, 0, 30, 200, true
        );

        when(applicationService.listActive()).thenReturn(List.of(dto));

        mockMvc.perform(get("/api/applications"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id", is(id.toString())))
            .andExpect(jsonPath("$[0].code", is("APP-001")))
            .andExpect(jsonPath("$[0].name", is("App Financeiro")));
    }

    @Test
    @DisplayName("GET /api/applications/{id} deve retornar 200 OK quando aplicação for encontrada")
    void shouldReturnApplicationById() throws Exception {
        UUID id = UUID.randomUUID();
        ApplicationDto dto = new ApplicationDto(
            id, "APP-001", "App Financeiro", "Core",
            BusinessCriticality.ALTA, DataSensitivity.CONFIDENCIAL,
            true, 1, 5, 0, 30, 200, true
        );

        when(applicationService.findById(id)).thenReturn(dto);

        mockMvc.perform(get("/api/applications/{id}", id))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(id.toString())))
            .andExpect(jsonPath("$.code", is("APP-001")))
            .andExpect(jsonPath("$.businessCriticality", is("ALTA")));
    }

    @Test
    @DisplayName("GET /api/applications/{id} deve retornar 404 NOT FOUND quando não existir")
    void shouldReturnNotFoundWhenApplicationDoesNotExist() throws Exception {
        UUID id = UUID.randomUUID();
        when(applicationService.findById(id))
            .thenThrow(new ResourceNotFoundException("Aplicação não encontrada para o ID: " + id));

        mockMvc.perform(get("/api/applications/{id}", id))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status", is(404)))
            .andExpect(jsonPath("$.message", containsString("Aplicação não encontrada")));
    }

    @Test
    @DisplayName("POST /api/applications deve retornar 201 CREATED com header Location")
    void shouldCreateApplicationSuccessfully() throws Exception {
        UUID id = UUID.randomUUID();
        ApplicationRequest request = new ApplicationRequest(
            "APP-001", "App Financeiro", "Core",
            BusinessCriticality.ALTA, DataSensitivity.CONFIDENCIAL,
            true, 1, 5, 0, 30, 200
        );

        ApplicationDto createdDto = new ApplicationDto(
            id, "APP-001", "App Financeiro", "Core",
            BusinessCriticality.ALTA, DataSensitivity.CONFIDENCIAL,
            true, 1, 5, 0, 30, 200, true
        );

        when(applicationService.create(any(ApplicationRequest.class))).thenReturn(createdDto);

        mockMvc.perform(post("/api/applications")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/applications/" + id)))
            .andExpect(jsonPath("$.id", is(id.toString())))
            .andExpect(jsonPath("$.code", is("APP-001")));
    }

    @Test
    @DisplayName("POST /api/applications deve retornar 400 BAD REQUEST quando validação de campos falhar")
    void shouldReturnBadRequestWhenValidationFails() throws Exception {
        // Request com código em branco e vulnerabilidades negativas
        ApplicationRequest invalidRequest = new ApplicationRequest(
            "", "Nome", "Categoria",
            BusinessCriticality.ALTA, DataSensitivity.CONFIDENCIAL,
            true, -1, 5, 0, 30, 200
        );

        mockMvc.perform(post("/api/applications")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(invalidRequest)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status", is(400)))
            .andExpect(jsonPath("$.error", is("Validation Failed")));
    }

    @Test
    @DisplayName("POST /api/applications deve retornar 400 BAD REQUEST quando código estiver duplicado")
    void shouldReturnBadRequestWhenCodeIsDuplicate() throws Exception {
        ApplicationRequest request = new ApplicationRequest(
            "APP-DUP", "Nome", "Categoria",
            BusinessCriticality.MEDIA, DataSensitivity.PUBLICO,
            false, 0, 0, 0, 0, 10
        );

        when(applicationService.create(any(ApplicationRequest.class)))
            .thenThrow(new BusinessException("Já existe uma aplicação cadastrada com o código 'APP-DUP'."));

        mockMvc.perform(post("/api/applications")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status", is(400)))
            .andExpect(jsonPath("$.message", containsString("Já existe uma aplicação cadastrada")));
    }

    @Test
    @DisplayName("PUT /api/applications/{id} deve retornar 200 OK com aplicação atualizada")
    void shouldUpdateApplicationSuccessfully() throws Exception {
        UUID id = UUID.randomUUID();
        ApplicationRequest request = new ApplicationRequest(
            "APP-001-UPDATED", "App Financeiro V2", "Core",
            BusinessCriticality.VITAL, DataSensitivity.RESTRITO_LGPD,
            true, 0, 3, 0, 15, 300
        );

        ApplicationDto updatedDto = new ApplicationDto(
            id, "APP-001-UPDATED", "App Financeiro V2", "Core",
            BusinessCriticality.VITAL, DataSensitivity.RESTRITO_LGPD,
            true, 0, 3, 0, 15, 300, true
        );

        when(applicationService.update(eq(id), any(ApplicationRequest.class))).thenReturn(updatedDto);

        mockMvc.perform(put("/api/applications/{id}", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(id.toString())))
            .andExpect(jsonPath("$.code", is("APP-001-UPDATED")))
            .andExpect(jsonPath("$.name", is("App Financeiro V2")));
    }

    @Test
    @DisplayName("PUT /api/applications/{id} deve retornar 404 NOT FOUND se aplicação não existir")
    void shouldReturnNotFoundWhenUpdatingNonExistentApplication() throws Exception {
        UUID id = UUID.randomUUID();
        ApplicationRequest request = new ApplicationRequest(
            "APP-001", "App Financeiro", "Core",
            BusinessCriticality.ALTA, DataSensitivity.CONFIDENCIAL,
            true, 1, 5, 0, 30, 200
        );

        when(applicationService.update(eq(id), any(ApplicationRequest.class)))
            .thenThrow(new ResourceNotFoundException("Aplicação não encontrada para o ID: " + id));

        mockMvc.perform(put("/api/applications/{id}", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status", is(404)));
    }

    @Test
    @DisplayName("DELETE /api/applications/{id} deve retornar 204 NO CONTENT ao desativar")
    void shouldReturnNoContentWhenDeletingApplication() throws Exception {
        UUID id = UUID.randomUUID();
        doNothing().when(applicationService).delete(id);

        mockMvc.perform(delete("/api/applications/{id}", id))
            .andExpect(status().isNoContent());

        verify(applicationService).delete(id);
    }

    @Test
    @DisplayName("DELETE /api/applications/{id} deve retornar 404 NOT FOUND se aplicação não existir")
    void shouldReturnNotFoundWhenDeletingNonExistentApplication() throws Exception {
        UUID id = UUID.randomUUID();
        doThrow(new ResourceNotFoundException("Aplicação não encontrada para o ID: " + id))
            .when(applicationService).delete(id);

        mockMvc.perform(delete("/api/applications/{id}", id))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status", is(404)));
    }
}
