package br.com.sadseguranca.security;

import br.com.sadseguranca.dto.LoginRequest;
import br.com.sadseguranca.dto.RegisterRequest;
import br.com.sadseguranca.dto.UserCreateRequest;
import br.com.sadseguranca.dto.UserStatusUpdateRequest;
import br.com.sadseguranca.dto.UserUpdateRequest;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.repository.UserRepository;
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
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UserManagementIntegrationTest {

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

    private final Map<UserRole, User> usersByRole = new EnumMap<>(UserRole.class);
    private final Map<UserRole, String> tokensByRole = new EnumMap<>(UserRole.class);
    private String suffix;

    @BeforeEach
    void setUp() {
        suffix = UUID.randomUUID().toString().substring(0, 8);

        for (UserRole role : UserRole.values()) {
            User user = new User(
                null,
                "Usuário " + role.name(),
                "users-api-" + role.name().toLowerCase() + "-" + suffix + "@sad.test.local",
                passwordEncoder.encode("SenhaUsers@2026"),
                role,
                true
            );
            User saved = userRepository.saveAndFlush(user);
            usersByRole.put(role, saved);
            tokensByRole.put(role, jwtService.generateToken(saved));
        }
    }

    @Test
    @DisplayName("CISO deve listar, consultar, cadastrar (sem expor hash/token), editar, inativar e reativar usuários")
    void cisoShouldExecuteFullUserManagementLifecycleWithoutExposingPasswordHash() throws Exception {
        String cisoToken = tokensByRole.get(UserRole.CISO);
        String newEmail = "gerenciado-" + suffix + "@sad.test.local";
        String rawPassword = "SenhaInicial@2026";

        // 1. Listagem
        MvcResult listResult = mockMvc.perform(get("/api/users")
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].email", hasItem(usersByRole.get(UserRole.RISK_ANALYST).getEmail())))
            .andExpect(jsonPath("$[0].createdAt", notNullValue()))
            .andExpect(jsonPath("$[0].password").doesNotExist())
            .andExpect(jsonPath("$[0].passwordHash").doesNotExist())
            .andReturn();
        assertThat(listResult.getResponse().getContentAsString()).doesNotContain("passwordHash");

        // 2. Cadastro administrativo (201, sem emitir token, senha BCrypt)
        UserCreateRequest createRequest = new UserCreateRequest(
            "  Ana Paula Gerenciada  ",
            "  " + newEmail.toUpperCase() + " ",
            rawPassword,
            UserRole.SECURITY_OPERATOR
        );

        MvcResult createResult = mockMvc.perform(post("/api/users")
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createRequest)))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/users/")))
            .andExpect(jsonPath("$.id", notNullValue()))
            .andExpect(jsonPath("$.name", is("Ana Paula Gerenciada")))
            .andExpect(jsonPath("$.email", is(newEmail)))
            .andExpect(jsonPath("$.role", is("SECURITY_OPERATOR")))
            .andExpect(jsonPath("$.active", is(true)))
            .andExpect(jsonPath("$.createdAt", notNullValue()))
            .andExpect(jsonPath("$.password").doesNotExist())
            .andExpect(jsonPath("$.passwordHash").doesNotExist())
            .andExpect(jsonPath("$.token").doesNotExist())
            .andReturn();

        String createBody = createResult.getResponse().getContentAsString();
        assertThat(createBody).doesNotContain(rawPassword);

        UUID createdId = UUID.fromString(objectMapper.readTree(createBody).get("id").asText());
        User persisted = userRepository.findById(createdId).orElseThrow();
        assertThat(persisted.getPasswordHash()).startsWith("$2");
        assertThat(passwordEncoder.matches(rawPassword, persisted.getPasswordHash())).isTrue();
        assertThat(createBody).doesNotContain(persisted.getPasswordHash());

        // 3. Detalhamento por ID
        mockMvc.perform(get("/api/users/{id}", createdId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(createdId.toString())))
            .andExpect(jsonPath("$.email", is(newEmail)))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // 4. Edição de nome e perfil (e-mail ignorado mesmo se enviado no JSON)
        String updateJson = """
            {
              "name": "  Ana Paula Atualizada  ",
              "role": "AUDITOR",
              "email": "tentativa-alterar@sad.test.local"
            }
            """;

        mockMvc.perform(put("/api/users/{id}", createdId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(updateJson))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name", is("Ana Paula Atualizada")))
            .andExpect(jsonPath("$.role", is("AUDITOR")))
            .andExpect(jsonPath("$.email", is(newEmail)))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // 5. Inativação lógica (login deve ser bloqueado com 403)
        mockMvc.perform(patch("/api/users/{id}/status", createdId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserStatusUpdateRequest(false))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active", is(false)))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest(newEmail, rawPassword))))
            .andExpect(status().isForbidden());

        // 6. Reativação lógica (login volta a funcionar)
        mockMvc.perform(patch("/api/users/{id}/status", createdId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserStatusUpdateRequest(true))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active", is(true)));

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest(newEmail, rawPassword))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token", notNullValue()));
    }

    @Test
    @DisplayName("RISK_ANALYST, AUDITOR e SECURITY_OPERATOR devem receber 403 em todos os endpoints de /api/users")
    void nonCisoRolesShouldReceive403AcrossAllUserManagementEndpoints() throws Exception {
        UUID targetId = usersByRole.get(UserRole.AUDITOR).getId();

        for (UserRole forbiddenRole : List.of(UserRole.RISK_ANALYST, UserRole.AUDITOR, UserRole.SECURITY_OPERATOR)) {
            String token = tokensByRole.get(forbiddenRole);

            assertForbidden(mockMvc.perform(get("/api/users").header(HttpHeaders.AUTHORIZATION, bearer(token))), "/api/users");
            assertForbidden(mockMvc.perform(get("/api/users/{id}", targetId).header(HttpHeaders.AUTHORIZATION, bearer(token))), "/api/users/" + targetId);

            UserCreateRequest createReq = new UserCreateRequest("Teste", "x-" + forbiddenRole.name() + "@sad.test.local", "Senha@1234", UserRole.AUDITOR);
            assertForbidden(
                mockMvc.perform(post("/api/users")
                    .header(HttpHeaders.AUTHORIZATION, bearer(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(createReq))),
                "/api/users"
            );

            assertForbidden(
                mockMvc.perform(put("/api/users/{id}", targetId)
                    .header(HttpHeaders.AUTHORIZATION, bearer(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(new UserUpdateRequest("Novo Nome", UserRole.AUDITOR)))),
                "/api/users/" + targetId
            );

            assertForbidden(
                mockMvc.perform(patch("/api/users/{id}/status", targetId)
                    .header(HttpHeaders.AUTHORIZATION, bearer(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(new UserStatusUpdateRequest(false)))),
                "/api/users/" + targetId + "/status"
            );
        }
    }

    @Test
    @DisplayName("Requisições sem autenticação em /api/users/** devem retornar HTTP 401")
    void unauthenticatedRequestsToUserManagementShouldReturn401() throws Exception {
        UUID targetId = usersByRole.get(UserRole.AUDITOR).getId();

        mockMvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users/{id}", targetId)).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/{id}", targetId).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/users/{id}/status", targetId).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/users/{id}", targetId)).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Deve validar e-mail duplicado (409), dados inválidos (400) e UUID inexistente (404)")
    void shouldValidateConflictBadRequestAndNotFound() throws Exception {
        String cisoToken = tokensByRole.get(UserRole.CISO);
        String existingEmail = usersByRole.get(UserRole.RISK_ANALYST).getEmail();

        // 409 Conflict (case-insensitive)
        UserCreateRequest duplicateEmailReq = new UserCreateRequest(
            "Duplicado",
            existingEmail.toUpperCase(),
            "SenhaValida@2026",
            UserRole.AUDITOR
        );
        mockMvc.perform(post("/api/users")
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(duplicateEmailReq)))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status", is(409)))
            .andExpect(jsonPath("$.path", is("/api/users")));

        // 400 Bad Request para criação inválida
        String[] invalidCreates = {
            """
            {"name": "   ", "email": "valido@sad.test.local", "password": "SenhaValida@1", "role": "AUDITOR"}
            """,
            """
            {"name": "Nome", "email": "formato-invalido", "password": "SenhaValida@1", "role": "AUDITOR"}
            """,
            """
            {"name": "Nome", "email": "valido@sad.test.local", "password": "123", "role": "AUDITOR"}
            """,
            """
            {"name": "Nome", "email": "valido@sad.test.local", "password": "SenhaValida@1", "role": "ADMIN"}
            """
        };
        for (String payload : invalidCreates) {
            mockMvc.perform(post("/api/users")
                    .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));
        }

        // 400 Bad Request para edição/status inválidos
        UUID targetId = usersByRole.get(UserRole.AUDITOR).getId();
        mockMvc.perform(put("/api/users/{id}", targetId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name": " ", "role": "AUDITOR"}
                    """))
            .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/users/{id}/status", targetId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isBadRequest());

        // 404 Not Found para UUID inexistente
        UUID unknownId = UUID.randomUUID();
        mockMvc.perform(get("/api/users/{id}", unknownId).header(HttpHeaders.AUTHORIZATION, bearer(cisoToken)))
            .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/users/{id}", unknownId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserUpdateRequest("Nome", UserRole.AUDITOR))))
            .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/users/{id}/status", unknownId)
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserStatusUpdateRequest(false))))
            .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Não deve permitir que o CISO inative a própria conta ou remova seu próprio perfil CISO")
    void shouldPreventCisoFromInactivatingOrDemotingOwnAccount() throws Exception {
        User ciso = usersByRole.get(UserRole.CISO);
        String cisoToken = tokensByRole.get(UserRole.CISO);

        // Cria um segundo CISO ativo para garantir que o bloqueio seja por autoproteção e não por último CISO
        User secondCiso = new User(
            null,
            "Segundo CISO",
            "segundo-ciso-" + suffix + "@sad.test.local",
            passwordEncoder.encode("SenhaCiso@2026"),
            UserRole.CISO,
            true
        );
        userRepository.saveAndFlush(secondCiso);

        mockMvc.perform(patch("/api/users/{id}/status", ciso.getId())
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserStatusUpdateRequest(false))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsString("própria conta")));

        mockMvc.perform(put("/api/users/{id}", ciso.getId())
                .header(HttpHeaders.AUTHORIZATION, bearer(cisoToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserUpdateRequest(ciso.getName(), UserRole.RISK_ANALYST))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsString("próprio perfil CISO")));

        User reloaded = userRepository.findById(ciso.getId()).orElseThrow();
        assertThat(reloaded.getActive()).isTrue();
        assertThat(reloaded.getRole()).isEqualTo(UserRole.CISO);
    }

    @Test
    @WithMockUser(username = "admin-externo@sad.test.local", roles = "CISO")
    @DisplayName("Não deve permitir inativar ou rebaixar o último CISO ativo do sistema")
    void shouldPreventInactivatingOrDemotingLastActiveCiso() throws Exception {
        User onlyActiveCiso = usersByRole.get(UserRole.CISO);

        // Garante na transação do teste que haja exatamente 1 CISO ativo no banco
        for (User u : userRepository.findAll()) {
            if (u.getRole() == UserRole.CISO && !u.getId().equals(onlyActiveCiso.getId())) {
                u.setActive(false);
                userRepository.saveAndFlush(u);
            }
        }
        assertThat(userRepository.countByRoleAndActiveTrue(UserRole.CISO)).isEqualTo(1L);

        mockMvc.perform(patch("/api/users/{id}/status", onlyActiveCiso.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserStatusUpdateRequest(false))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsString("último CISO ativo")));

        mockMvc.perform(put("/api/users/{id}", onlyActiveCiso.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UserUpdateRequest(onlyActiveCiso.getName(), UserRole.AUDITOR))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsString("último CISO ativo")));
    }

    @Test
    @DisplayName("Cadastro público em POST /api/auth/register deve continuar funcionando normalmente")
    void publicRegistrationShouldContinueWorkingNormally() throws Exception {
        String email = "publico-etapa6-" + suffix + "@sad.test.local";
        RegisterRequest req = new RegisterRequest("Visitante", email, "SenhaPublica@2026", UserRole.AUDITOR);

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.email", is(email)))
            .andExpect(jsonPath("$.role", is("AUDITOR")))
            .andExpect(jsonPath("$.active", is(true)));
    }

    private void assertForbidden(ResultActions actions, String expectedPath) throws Exception {
        actions
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status", is(403)))
            .andExpect(jsonPath("$.error", is("Forbidden")))
            .andExpect(jsonPath("$.path", is(expectedPath)));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
