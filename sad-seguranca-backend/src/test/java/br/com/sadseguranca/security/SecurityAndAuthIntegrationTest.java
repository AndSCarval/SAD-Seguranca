package br.com.sadseguranca.security;

import br.com.sadseguranca.dto.LoginRequest;
import br.com.sadseguranca.dto.RegisterRequest;
import br.com.sadseguranca.entity.User;
import br.com.sadseguranca.enums.UserRole;
import br.com.sadseguranca.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SecurityAndAuthIntegrationTest {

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

    @Value("${jwt.secret}")
    private String jwtSecret;

    private User activeUser;
    private User inactiveUser;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        activeUser = new User();
        activeUser.setName("Dr. Carlos Mendes");
        activeUser.setEmail("ciso-" + suffix + "@sad.test.local");
        activeUser.setPasswordHash(passwordEncoder.encode("SenhaSegura@2026"));
        activeUser.setRole(UserRole.CISO);
        activeUser.setActive(true);
        activeUser = userRepository.save(activeUser);

        inactiveUser = new User();
        inactiveUser.setName("Analista Inativo");
        inactiveUser.setEmail("inativo-" + suffix + "@sad.test.local");
        inactiveUser.setPasswordHash(passwordEncoder.encode("SenhaSegura@2026"));
        inactiveUser.setRole(UserRole.RISK_ANALYST);
        inactiveUser.setActive(false);
        inactiveUser = userRepository.save(inactiveUser);
    }

    @Test
    @DisplayName("POST /api/auth/login deve autenticar com credenciais válidas (case-insensitive) e não expor senha ou hash")
    void shouldAuthenticateWithValidCredentialsAndCaseInsensitiveEmail() throws Exception {
        LoginRequest request = new LoginRequest(activeUser.getEmail().toUpperCase(), "SenhaSegura@2026");

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token", notNullValue()))
            .andExpect(jsonPath("$.expiresAt", notNullValue()))
            .andExpect(jsonPath("$.user.id", is(activeUser.getId().toString())))
            .andExpect(jsonPath("$.user.name", is("Dr. Carlos Mendes")))
            .andExpect(jsonPath("$.user.email", is(activeUser.getEmail())))
            .andExpect(jsonPath("$.user.role", is("CISO")))
            .andExpect(jsonPath("$.user.active", is(true)))
            .andExpect(jsonPath("$.user.password").doesNotExist())
            .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
            .andReturn();

        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain(activeUser.getPasswordHash());
    }

    @Test
    @DisplayName("POST /api/auth/login deve retornar 401 padronizado para senha incorreta ou usuário inexistente")
    void shouldReturn401ForWrongPasswordOrNonExistentUser() throws Exception {
        LoginRequest wrongPassword = new LoginRequest(activeUser.getEmail(), "SenhaErrada@999");

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(wrongPassword)))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)))
            .andExpect(jsonPath("$.error", is("Unauthorized")))
            .andExpect(jsonPath("$.path", is("/api/auth/login")));

        LoginRequest nonExistent = new LoginRequest("naoexiste-" + UUID.randomUUID() + "@sad.test.local", "Senha@123");

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(nonExistent)))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)))
            .andExpect(jsonPath("$.error", is("Unauthorized")))
            .andExpect(jsonPath("$.path", is("/api/auth/login")));
    }

    @Test
    @DisplayName("POST /api/auth/login deve retornar 403 padronizado para usuário inativo")
    void shouldReturn403ForInactiveUser() throws Exception {
        LoginRequest inactiveLogin = new LoginRequest(inactiveUser.getEmail(), "SenhaSegura@2026");

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(inactiveLogin)))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status", is(403)))
            .andExpect(jsonPath("$.error", is("Forbidden")))
            .andExpect(jsonPath("$.message", is("Usuário inativo.")))
            .andExpect(jsonPath("$.path", is("/api/auth/login")));
    }

    @Test
    @DisplayName("GET /api/health deve estar liberado sem autenticação e rotas /api/** devem exigir token (401)")
    void shouldAllowHealthAndProtectApiRoutes() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status", is("UP")));

        mockMvc.perform(get("/api/applications"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)))
            .andExpect(jsonPath("$.error", is("Unauthorized")))
            .andExpect(jsonPath("$.path", is("/api/applications")));

        mockMvc.perform(get("/api/auth/me"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)))
            .andExpect(jsonPath("$.error", is("Unauthorized")))
            .andExpect(jsonPath("$.path", is("/api/auth/me")));
    }

    @Test
    @DisplayName("Token válido deve liberar /api/applications e /api/auth/me; token inválido, expirado ou inativo deve retornar 401")
    void shouldValidateBearerTokensOnProtectedEndpoints() throws Exception {
        String validToken = jwtService.generateToken(activeUser);

        mockMvc.perform(get("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
            .andExpect(status().isOk());

        MvcResult meResult = mockMvc.perform(get("/api/auth/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id", is(activeUser.getId().toString())))
            .andExpect(jsonPath("$.name", is("Dr. Carlos Mendes")))
            .andExpect(jsonPath("$.email", is(activeUser.getEmail())))
            .andExpect(jsonPath("$.role", is("CISO")))
            .andExpect(jsonPath("$.active", is(true)))
            .andExpect(jsonPath("$.passwordHash").doesNotExist())
            .andReturn();

        JsonNode meJson = objectMapper.readTree(meResult.getResponse().getContentAsString());
        assertThat(meJson.has("password")).isFalse();
        assertThat(meJson.has("passwordHash")).isFalse();

        // Token inválido
        mockMvc.perform(get("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, "Bearer token.invalido.aqui"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)));

        // Token expirado
        SecretKey key = Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
        String expiredToken = Jwts.builder()
            .subject(activeUser.getEmail())
            .claim("userId", activeUser.getId().toString())
            .claim("email", activeUser.getEmail())
            .claim("name", activeUser.getName())
            .claim("role", activeUser.getRole().name())
            .issuedAt(new Date(System.currentTimeMillis() - 60_000))
            .expiration(new Date(System.currentTimeMillis() - 5_000))
            .signWith(key)
            .compact();

        mockMvc.perform(get("/api/auth/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)));

        // Token de usuário inativo
        String inactiveToken = jwtService.generateToken(inactiveUser);
        mockMvc.perform(get("/api/applications")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + inactiveToken))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status", is(401)));
    }

    @Test
    @DisplayName("CORS deve permitir requisições preflight do frontend Angular (http://localhost:4200)")
    void shouldAllowCorsForAngularOrigin() throws Exception {
        mockMvc.perform(options("/api/applications")
                .header(HttpHeaders.ORIGIN, "http://localhost:4200")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type"))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200"))
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
    }

    @Test
    @WithMockUser(username = "usuario-inativo-via-me@sad.test.local")
    @DisplayName("GET /api/auth/me deve retornar 403 padronizado se usuário autenticado estiver inativo")
    void shouldReturn403InAuthMeWhenAuthenticatedUserIsInactive() throws Exception {
        // Cria usuário com mesmo username inativo para validar resposta 403 sem vazamento de detalhes
        User disabledUser = new User();
        disabledUser.setName("Desativado");
        disabledUser.setEmail("usuario-inativo-via-me@sad.test.local");
        disabledUser.setPasswordHash(passwordEncoder.encode("Senha@123"));
        disabledUser.setRole(UserRole.AUDITOR);
        disabledUser.setActive(false);
        userRepository.save(disabledUser);

        mockMvc.perform(get("/api/auth/me"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status", is(403)))
            .andExpect(jsonPath("$.error", is("Forbidden")))
            .andExpect(jsonPath("$.path", is("/api/auth/me")));
    }

    @Test
    @DisplayName("POST /api/auth/register deve permitir cadastro público para todos os perfis, gravar BCrypt e permitir login posterior")
    void shouldAllowPublicRegistrationForAllFourRolesWithBcryptAndSubsequentLogin() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        for (UserRole role : UserRole.values()) {
            String rawPassword = "SenhaForte@" + role.name();
            String mixedEmail = "  Reg." + role.name() + "." + suffix + "@SAD.Test.Local ";
            String expectedEmail = "reg." + role.name().toLowerCase() + "." + suffix + "@sad.test.local";

            RegisterRequest registerRequest = new RegisterRequest(
                "  Novo " + role.name() + "  ",
                mixedEmail,
                rawPassword,
                role
            );

            MvcResult registerResult = mockMvc.perform(post("/api/auth/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(registerRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.name", is("Novo " + role.name())))
                .andExpect(jsonPath("$.email", is(expectedEmail)))
                .andExpect(jsonPath("$.role", is(role.name())))
                .andExpect(jsonPath("$.active", is(true)))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn();

            String responseBody = registerResult.getResponse().getContentAsString();
            assertThat(responseBody).doesNotContain(rawPassword);

            User persisted = userRepository.findByEmailIgnoreCase(expectedEmail).orElseThrow();
            assertThat(persisted.getId()).isNotNull();
            assertThat(persisted.getActive()).isTrue();
            assertThat(persisted.getRole()).isEqualTo(role);
            assertThat(persisted.getPasswordHash()).startsWith("$2");
            assertThat(persisted.getPasswordHash()).isNotEqualTo(rawPassword);
            assertThat(passwordEncoder.matches(rawPassword, persisted.getPasswordHash())).isTrue();
            assertThat(responseBody).doesNotContain(persisted.getPasswordHash());

            // Usuário recém-cadastrado deve conseguir fazer login normalmente
            mockMvc.perform(post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(new LoginRequest(expectedEmail, rawPassword))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", notNullValue()))
                .andExpect(jsonPath("$.user.role", is(role.name())));
        }
    }

    @Test
    @DisplayName("POST /api/auth/register deve ignorar active/passwordHash enviados pelo cliente")
    void shouldIgnoreClientSuppliedActiveOrPasswordHashFieldsOnRegister() throws Exception {
        String email = "forged-" + UUID.randomUUID().toString().substring(0, 8) + "@sad.test.local";
        String rawPassword = "SenhaValida@2026";
        String rawJson = """
            {
              "name": "Operador Teste",
              "email": "%s",
              "password": "%s",
              "role": "SECURITY_OPERATOR",
              "active": false,
              "passwordHash": "hash-forjado-pelo-cliente"
            }
            """.formatted(email, rawPassword);

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(rawJson))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.active", is(true)))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());

        User persisted = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(persisted.getActive()).isTrue();
        assertThat(persisted.getPasswordHash()).isNotEqualTo("hash-forjado-pelo-cliente");
        assertThat(passwordEncoder.matches(rawPassword, persisted.getPasswordHash())).isTrue();
    }

    @Test
    @DisplayName("POST /api/auth/register deve retornar 409 Conflict para e-mail duplicado (case-insensitive)")
    void shouldReturn409ConflictWhenRegisteringDuplicateEmailCaseInsensitive() throws Exception {
        RegisterRequest duplicateRequest = new RegisterRequest(
            "Outro Nome",
            activeUser.getEmail().toUpperCase(),
            "SenhaSegura@2026",
            UserRole.AUDITOR
        );

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(duplicateRequest)))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status", is(409)))
            .andExpect(jsonPath("$.error", is("Conflict")))
            .andExpect(jsonPath("$.path", is("/api/auth/register")));
    }

    @Test
    @DisplayName("POST /api/auth/register deve retornar 400 para nome, e-mail, senha ou perfil inválidos/ausentes")
    void shouldReturn400ForInvalidOrMissingRegistrationFields() throws Exception {
        String[] invalidPayloads = {
            """
            {"name": "   ", "email": "valido@sad.test.local", "password": "SenhaValida@1", "role": "CISO"}
            """,
            """
            {"name": "Nome Válido", "email": "email-invalido", "password": "SenhaValida@1", "role": "CISO"}
            """,
            """
            {"name": "Nome Válido", "email": "valido@sad.test.local", "password": "curta", "role": "CISO"}
            """,
            """
            {"name": "Nome Válido", "email": "valido@sad.test.local", "password": "SenhaValida@1"}
            """,
            """
            {"name": "Nome Válido", "email": "valido@sad.test.local", "password": "SenhaValida@1", "role": "SUPER_ADMIN"}
            """
        };

        for (String payload : invalidPayloads) {
            mockMvc.perform(post("/api/auth/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.path", is("/api/auth/register")));
        }
    }
}
