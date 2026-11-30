package br.com.sadseguranca.security;

import br.com.sadseguranca.dto.ApplicationDto;
import br.com.sadseguranca.dto.ApplicationRequest;
import br.com.sadseguranca.dto.AssessmentRequest;
import br.com.sadseguranca.dto.LoginRequest;
import br.com.sadseguranca.dto.RegisterRequest;
import br.com.sadseguranca.dto.RiskAssessmentDto;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.BusinessCriticality;
import br.com.sadseguranca.enums.DataSensitivity;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.repository.UserRepository;
import br.com.sadseguranca.service.ApplicationService;
import br.com.sadseguranca.service.RiskAssessmentService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class RbacAuthorizationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ApplicationService applicationService;

    @Autowired
    private RiskAssessmentService riskAssessmentService;

    private final Map<UserRole, String> tokensByRole = new EnumMap<>(UserRole.class);
    private final Map<UserRole, User> usersByRole = new EnumMap<>(UserRole.class);

    private ApplicationDto existingApplication;
    private RiskAssessmentDto existingAssessment;
    private String suffix;

    @BeforeEach
    void setUp() {
        suffix = UUID.randomUUID().toString().substring(0, 8);

        for (UserRole role : UserRole.values()) {
            User user = new User(
                null,
                "Usuário " + role.name(),
                "rbac-" + role.name().toLowerCase() + "-" + suffix + "@sad.test.local",
                passwordEncoder.encode("SenhaRbac@2026"),
                role,
                true
            );
            User saved = userRepository.save(user);
            usersByRole.put(role, saved);
            tokensByRole.put(role, jwtService.generateToken(saved));
        }

        existingApplication = applicationService.create(buildApplicationRequest("APP-RBAC-" + suffix, "Aplicação Base RBAC"));
        existingAssessment = riskAssessmentService.evaluateApplication(existingApplication.id());
    }

    @Test
    @DisplayName("CISO deve acessar todas as operações permitidas de aplicações, avaliações, perfil e passar pela barreira RBAC administrativa")
    void cisoShouldAccessAllAllowedOperations() throws Exception {
        String token = tokensByRole.get(UserRole.CISO);

        mockMvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role", is("CISO")));

        mockMvc.perform(get("/api/applications").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/applications/{id}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        MvcResult createResult = mockMvc.perform(post("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-CISO-" + suffix, "App CISO"))))
            .andExpect(status().isCreated())
            .andReturn();
        UUID createdAppId = UUID.fromString(objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText());

        mockMvc.perform(put("/api/applications/{id}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-CISO-" + suffix, "App CISO Editada"))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/assessments/applications/{applicationId}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/assessments")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssessmentRequest(createdAppId, usersByRole.get(UserRole.CISO).getId()))))
            .andExpect(status().isCreated());

        mockMvc.perform(get("/api/assessments/applications/{applicationId}/latest", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/applications/{applicationId}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/{id}", existingAssessment.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(delete("/api/applications/{id}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isNoContent());

        MvcResult adminRouteResult = mockMvc.perform(get("/api/users")
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andReturn();
        assertThat(adminRouteResult.getResponse().getStatus()).isNotIn(401, 403);
    }

    @Test
    @DisplayName("RISK_ANALYST deve operar aplicações e avaliações de risco e receber 403 ao inativar aplicações ou acessar rota de usuários")
    void riskAnalystShouldManageAppsAndAssessmentsButBeForbiddenOnDeleteAndAdminUsers() throws Exception {
        String token = tokensByRole.get(UserRole.RISK_ANALYST);

        mockMvc.perform(get("/api/applications").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        MvcResult createResult = mockMvc.perform(post("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-RISK-" + suffix, "App Analista"))))
            .andExpect(status().isCreated())
            .andReturn();
        UUID createdAppId = UUID.fromString(objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText());

        mockMvc.perform(put("/api/applications/{id}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-RISK-" + suffix, "App Analista V2"))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/assessments/applications/{applicationId}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/assessments")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssessmentRequest(createdAppId, null))))
            .andExpect(status().isCreated());

        mockMvc.perform(get("/api/assessments/applications/{applicationId}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/{id}", existingAssessment.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        assertForbidden(
            mockMvc.perform(delete("/api/applications/{id}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/applications/" + createdAppId
        );

        assertForbidden(mockMvc.perform(get("/api/users").header(HttpHeaders.AUTHORIZATION, bearer(token))), "/api/users");
    }

    @Test
    @DisplayName("AUDITOR deve realizar consultas e receber 403 em todas as operações de escrita e gerenciamento de usuários")
    void auditorShouldReadOnlyAndReceive403OnWriteAndAdminOperations() throws Exception {
        String token = tokensByRole.get(UserRole.AUDITOR);

        mockMvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/applications").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/applications/{id}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/applications/{applicationId}/latest", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/applications/{applicationId}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/{id}", existingAssessment.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        assertForbidden(
            mockMvc.perform(post("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-AUD-" + suffix, "App Auditor")))),
            "/api/applications"
        );

        assertForbidden(
            mockMvc.perform(put("/api/applications/{id}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest(existingApplication.code(), "Tentativa Auditor")))),
            "/api/applications/" + existingApplication.id()
        );

        assertForbidden(
            mockMvc.perform(delete("/api/applications/{id}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/applications/" + existingApplication.id()
        );

        assertForbidden(
            mockMvc.perform(post("/api/assessments/applications/{applicationId}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/assessments/applications/" + existingApplication.id()
        );

        assertForbidden(
            mockMvc.perform(post("/api/assessments")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssessmentRequest(existingApplication.id(), null)))),
            "/api/assessments"
        );

        assertForbidden(
            mockMvc.perform(get("/api/users").header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/users"
        );
    }

    @Test
    @DisplayName("SECURITY_OPERATOR deve consultar, cadastrar e editar aplicações, mas receber 403 ao inativar, avaliar, ver histórico ou gerenciar usuários")
    void securityOperatorShouldManageAppsAndViewLatestButBeForbiddenOnDeleteAssessmentsHistoryAndAdmin() throws Exception {
        String token = tokensByRole.get(UserRole.SECURITY_OPERATOR);

        mockMvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/applications").header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/applications/{id}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/assessments/applications/{applicationId}/latest", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token)))
            .andExpect(status().isOk());

        MvcResult createResult = mockMvc.perform(post("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-SEC-" + suffix, "App Operador"))))
            .andExpect(status().isCreated())
            .andReturn();
        UUID createdAppId = UUID.fromString(objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText());

        mockMvc.perform(put("/api/applications/{id}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(buildApplicationRequest("APP-SEC-" + suffix, "App Operador V2"))))
            .andExpect(status().isOk());

        assertForbidden(
            mockMvc.perform(delete("/api/applications/{id}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/applications/" + createdAppId
        );

        assertForbidden(
            mockMvc.perform(post("/api/assessments/applications/{applicationId}", createdAppId)
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/assessments/applications/" + createdAppId
        );

        assertForbidden(
            mockMvc.perform(post("/api/assessments")
                .header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssessmentRequest(createdAppId, null)))),
            "/api/assessments"
        );

        assertForbidden(
            mockMvc.perform(get("/api/assessments/applications/{applicationId}", existingApplication.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/assessments/applications/" + existingApplication.id()
        );

        assertForbidden(
            mockMvc.perform(get("/api/assessments/{id}", existingAssessment.id())
                .header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/assessments/" + existingAssessment.id()
        );

        assertForbidden(
            mockMvc.perform(get("/api/users").header(HttpHeaders.AUTHORIZATION, bearer(token))),
            "/api/users"
        );
    }

    @Test
    @DisplayName("Endpoints públicos devem continuar acessíveis sem JWT e rotas protegidas sem token devem retornar 401")
    void publicEndpointsShouldRemainAccessibleAndUnauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status", is("UP")));

        String publicEmail = "publico-" + suffix + "@sad.test.local";
        RegisterRequest registerRequest = new RegisterRequest(
            "Visitante Público",
            publicEmail,
            "SenhaPublica@2026",
            UserRole.RISK_ANALYST
        );

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(registerRequest)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.email", is(publicEmail)));

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest(publicEmail, "SenhaPublica@2026"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token", notNullValue()));

        mockMvc.perform(get("/api/applications")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/assessments/applications/{applicationId}", existingApplication.id())).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/assessments/applications/{applicationId}", existingApplication.id())).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    private void assertForbidden(org.springframework.test.web.servlet.ResultActions actions, String expectedPath) throws Exception {
        actions
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status", is(403)))
            .andExpect(jsonPath("$.error", is("Forbidden")))
            .andExpect(jsonPath("$.path", is(expectedPath)));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private ApplicationRequest buildApplicationRequest(String code, String name) {
        return new ApplicationRequest(
            code,
            name,
            "Core",
            BusinessCriticality.ALTA,
            DataSensitivity.CONFIDENCIAL,
            true,
            2,
            8,
            1,
            45,
            500
        );
    }
}
