# Aegis — Backend (`sad-seguranca-backend`)

Documentação técnica complementar da API REST do **Aegis** (*Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação*).

> Para o roteiro completo de instalação da plataforma inteira (PostgreSQL + Backend + Frontend) e passos de avaliação funcional, consulte o [`README.md` principal na raiz do repositório](../README.md).

---

## 1. Responsabilidade e Arquitetura Geral

O `sad-seguranca-backend` é a fonte oficial de persistência, segurança e decisão do Aegis. Suas responsabilidades centrais são:

- **Gestão do portfólio de aplicações:** cadastro, consulta, edição, validação cadastral (`criticalVulnerabilities <= totalVulnerabilities`) e inativação lógica (`active = false`) mantendo o histórico intacto.
- **Motor oficial de decisão (WSM + Regras `R1`–`R4`):** normalização dos 8 indicadores, cálculo do **RPI (*Risk Priority Index*, 0 a 100)** via Soma Ponderada Multicritério vinculada à `MethodologyVersion` ativa, atribuição de `initialPriority` e aplicação determinística das regras `R1`–`R4`, gerando prioridade final, `criteriaBreakdown` e alertas.
- **Histórico imutável por *snapshot*:** cada avaliação oficial persiste o retrato dos 8 indicadores no momento da execução (`assessment_indicators`) e as regras acionadas (`assessment_rules`).
- **Autenticação, autorização RBAC e gestão de usuários:** registro público (`/api/auth/register`), login stateless com JWT (`/api/auth/login`), consulta da sessão atual (`/api/auth/me`) e CRUD administrativo de usuários (`/api/users`) restrito ao perfil `CISO`.

### Fluxo arquitetural em camadas

```text
Requisição HTTP
  └──► JwtAuthenticationFilter (validação Bearer JWT + contexto Spring Security)
        └──► SecurityConfig + @PreAuthorize (autenticação stateless + RBAC por perfil)
              └──► Controller REST (validação Bean Validation via @Valid)
                    └──► Service (@Transactional + regras de negócio e cálculo oficial)
                          └──► Repository (Spring Data JPA / Hibernate)
                                └──► PostgreSQL (schema validado contra migrations Flyway V1–V13)
```

---

## 2. Tecnologias e Versões Identificadas

Extraídas diretamente de [`pom.xml`](pom.xml) e [`application.yml`](src/main/resources/application.yml):

| Tecnologia / Biblioteca | Versão | Papel no projeto |
| :--- | :--- | :--- |
| **Java** | `21` (LTS) | Linguagem e runtime configurados no `pom.xml` |
| **Spring Boot** | `3.3.5` | Framework principal (`spring-boot-starter-parent`) |
| **Spring Web / Validation** | Gerenciada pelo Spring Boot 3.3.5 | API REST MVC e validação declarativa (`jakarta.validation`) |
| **Spring Data JPA / Hibernate** | Gerenciada pelo Spring Boot 3.3.5 | Persistência relacional (`ddl-auto: validate`, `open-in-view: false`) |
| **Spring Security** | Gerenciada pelo Spring Boot 3.3.5 | Autenticação stateless e autorização por rota e método (`@EnableMethodSecurity`) |
| **JJWT (`jjwt-api`, `jjwt-impl`, `jjwt-jackson`)** | `0.12.6` | Geração e validação de tokens JWT assinados com HMAC-SHA256 |
| **PostgreSQL JDBC Driver** | Gerenciada pelo Spring Boot 3.3.5 | Driver de conexão com o banco PostgreSQL |
| **Flyway (`flyway-core`, `flyway-database-postgresql`)** | Gerenciada pelo Spring Boot 3.3.5 | Versionamento e execução automática das migrações SQL (`V1`–`V13`) |
| **BCrypt (`BCryptPasswordEncoder`)** | Spring Security Crypto | Hash seguro de senhas |
| **JUnit 5 / Mockito / MockMvc / Spring Security Test** | Gerenciada pelo Spring Boot 3.3.5 | Suíte de testes unitários, slice `@WebMvcTest` e integração `@SpringBootTest` |

---

## 3. Pré-requisitos Específicos

- **Java JDK 21+** (`<java.version>21</java.version>`).
- **Apache Maven 3.9+** instalado no `PATH` *(o módulo não contém `mvnw` / `mvnw.cmd`)*.
- **PostgreSQL** em execução e acessível na porta `5432` (ou conforme `DB_URL`) com o banco `sad_seguranca` criado.

---

## 4. Variáveis de Ambiente

Definidas em [`src/main/resources/application.yml`](src/main/resources/application.yml):

| Variável | Obrigatória em runtime? | Valor padrão (runtime) | Valor fallback (`src/test`) | Finalidade |
| :--- | :---: | :--- | :--- | :--- |
| `DB_URL` | Não | `jdbc:postgresql://localhost:5432/sad_seguranca` | `jdbc:postgresql://localhost:5432/sad_seguranca` | String JDBC de conexão com o PostgreSQL |
| `DB_USERNAME` | **Sim** | *Sem padrão* | `postgres` | Usuário de autenticação no PostgreSQL |
| `DB_PASSWORD` | **Sim** | *Sem padrão* | `postgres` | Senha do usuário no PostgreSQL |
| `JWT_SECRET` | **Sim** | *Sem padrão* | Placeholder exclusivo de teste (48 bytes) | Chave secreta usada na assinatura HMAC-SHA256 do JWT; **deve possuir no mínimo 32 bytes/caracteres em UTF-8**, caso contrário `JwtService` falha na inicialização |
| `JWT_EXPIRATION_MS` | Não | `28800000` (8 horas) | `3600000` (1 hora) | Tempo de expiração do token JWT em milissegundos (deve ser `> 0`) |

> **Variáveis adicionais de seed:** quando os perfis `local` ou `dev` estão ativos, `LocalUserSeeder` lê até 12 variáveis `SEED_*` (detalhadas na [Seção 11](#11-seed-de-usuários-iniciais-localuserseeder)).

---

## 5. Perfis Spring Disponíveis e Diferenças

O projeto não define nenhum `spring.profiles.active` padrão no `application.yml`. Os comportamentos por perfil são:

| Perfil / Contexto | Como é ativado | Comportamento |
| :--- | :--- | :--- |
| **Padrão (nenhum perfil ativo)** | `mvn spring-boot:run` | Executa com `src/main/resources/application.yml`. O `LocalUserSeeder` **não é registrado**, mantendo o banco sem usuários pré-criados até que sejam cadastrados via `/api/auth/register` ou `/api/users`. Exige `DB_USERNAME`, `DB_PASSWORD` e `JWT_SECRET`. |
| **`local` ou `dev`** | `SPRING_PROFILES_ACTIVE=local` (ou `dev`) ou `-Dspring-boot.run.profiles=local` | Mantém todas as regras do `application.yml` principal e ativa o bean `LocalUserSeeder` (`@Profile({"local", "dev"})`) para criar usuários iniciais idempotentes a partir de variáveis `SEED_*`. |
| **Testes automatizados** | `mvn test` / `mvn clean package` | O classpath de testes inclui [`src/test/resources/application.yml`](src/test/resources/application.yml), fornecendo valores padrão locais (`postgres`/`postgres` e chave placeholder de teste) quando variáveis de ambiente não estão exportadas. |

---

## 6. PostgreSQL e Migrações Flyway

- **Banco utilizado:** `sad_seguranca` (padrão `jdbc:postgresql://localhost:5432/sad_seguranca`).
- **Configuração JPA:** `spring.jpa.hibernate.ddl-auto: validate` — o Hibernate **não cria nem altera tabelas**; apenas valida que as entidades correspondem exatamente ao schema gerado pelo Flyway.
- **Configuração Flyway:** `enabled: true`, `locations: classpath:db/migration`. As migrações são aplicadas automaticamente na subida da aplicação e dos testes de integração.

### Inventário de migrations (`V1` a `V13`)

| Arquivo | Descrição |
| :--- | :--- |
| `V1__create_users.sql` | Tabela `users` (UUID, nome, e-mail único, hash BCrypt, perfil `role`, flag `active`, `created_at`) |
| `V2__create_applications.sql` | Tabela `applications` com código único, categoria, indicadores de risco e flag `active` |
| `V3__create_methodology_versions.sql` | Versionamento das metodologias de risco (`methodology_versions`) |
| `V4__create_risk_weights.sql` | Pesos dos 8 critérios por versão metodológica (`risk_weights`) |
| `V5__create_risk_rules.sql` | Definição das regras de salvaguarda vinculadas à metodologia (`risk_rules`) |
| `V6__create_clusters.sql` | Perfis de clusterização e centróides em `JSONB` (`clusters`) |
| `V7__create_risk_assessments.sql` | Registro histórico imutável de avaliações (`risk_assessments`) |
| `V8__create_assessment_indicators.sql` | *Snapshot* 1:1 dos 8 indicadores avaliados (`assessment_indicators`) |
| `V9__create_assessment_rules.sql` | Regras acionadas em cada avaliação (`assessment_rules`) |
| `V10__create_simulations.sql` | Estrutura relacional de simulações (`simulations`) |
| `V11__create_simulation_indicators.sql` | Indicadores vinculados às simulações (`simulation_indicators`) |
| `V12__seed_initial_methodology_and_rules.sql` | Carga inicial da metodologia `1.0.0`, pesos (soma = `1,0000`) e regras `R1`–`R4` |
| `V13__add_initial_priority_and_technical_debt_to_risk_assessments.sql` | Inclui `initial_priority` e `technical_debt_alert` em `risk_assessments` |

---

## 7. Comandos Maven

Execute sempre dentro do diretório `sad-seguranca-backend/`:

- **Iniciar a aplicação (perfil padrão):**
  ```bash
  mvn spring-boot:run
  ```
- **Iniciar com o perfil `local` (com seed habilitado):**
  ```powershell
  # PowerShell (aspas são necessárias por causa do ponto na flag -D)
  mvn spring-boot:run "-Dspring-boot.run.profiles=local"
  ```
  ```bash
  # Bash / Linux / macOS
  mvn spring-boot:run -Dspring-boot.run.profiles=local
  ```
- **Executar todos os testes (unitários, `@WebMvcTest` e integração `@SpringBootTest`):**
  ```bash
  mvn test
  ```
- **Limpar, testar e gerar o pacote `.jar` executável:**
  ```bash
  mvn clean package
  ```

> **Requisito para `mvn test` e `mvn clean package`:** as classes `@SpringBootTest` (`SadSegurancaApplicationTests`, `SecurityAndAuthIntegrationTest`, `RbacAuthorizationIntegrationTest` e `UserManagementIntegrationTest`) conectam-se ao PostgreSQL real configurado em `DB_URL` (padrão `localhost:5432/sad_seguranca`) e executam as migrations Flyway. Certifique-se de que o PostgreSQL e o banco `sad_seguranca` estejam ativos antes de rodar os testes.

---

## 8. Estrutura Geral dos Pacotes (`br.com.sadseguranca`)

```text
src/main/java/br/com/sadseguranca/
├── SadSegurancaApplication.java        # Classe principal (@SpringBootApplication)
├── config/                             # Segurança, CORS, BCrypt e seed opcional
│   ├── LocalUserSeeder.java            # Carga inicial idempotente (@Profile {"local", "dev"})
│   ├── PasswordConfig.java             # Bean BCryptPasswordEncoder
│   ├── SecurityConfig.java             # FilterChain stateless, CORS (localhost:4200), 401/403 JSON
│   └── WebConfig.java                  # Mapeamento CORS WebMvc
├── controller/                         # Endpoints REST (/api/**) e anotações @PreAuthorize
│   ├── ApplicationController.java
│   ├── AuthController.java
│   ├── HealthController.java
│   ├── RiskAssessmentController.java
│   └── UserController.java
├── dto/                                # Records de entrada/saída com Bean Validation
├── entity/                             # Entidades JPA mapeadas para as tabelas Flyway
├── enums/                              # BusinessCriticality, DataSensitivity, PriorityLevel, SimulationStatus, UserRole
├── exception/                          # GlobalExceptionHandler, ErrorResponse, BusinessException, ConflictException, ResourceNotFoundException
├── mapper/                             # ApplicationMapper e RiskAssessmentMapper
├── repository/                         # Interfaces Spring Data JPA
├── security/                           # CustomUserDetailsService, JwtAuthenticationFilter, JwtService
└── service/                            # Regras de negócio, cálculo RPI, motor R1–R4, auth e usuários
    ├── ApplicationService.java
    ├── AuthService.java
    ├── MethodologyService.java
    ├── RiskAssessmentService.java
    ├── RiskCalculationService.java
    ├── RiskRuleEngineService.java
    └── UserService.java
```

---

## 9. Principais Endpoints da API

Porta padrão: `8080` | Prefixo: `/api` | Origem permitida via CORS: `http://localhost:4200`.

### Saúde da API (`/api/health`)

| Método | Rota | Autenticação / Perfil | Finalidade |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Público (`permitAll`) | Verifica disponibilidade do serviço (`status: "UP"`) |

### Autenticação (`/api/auth`)

| Método | Rota | Autenticação / Perfil | Finalidade |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Público (`permitAll`) | Cadastro público de usuário com `name`, `email`, `password` (8–128 chars) e `role`; retorna HTTP `201` (`409` se e-mail duplicado) |
| `POST` | `/api/auth/login` | Público (`permitAll`) | Autentica e-mail/senha ativos e retorna `{ token, expiresAt, user }` (`401` credenciais inválidas; `403` usuário inativo) |
| `GET` | `/api/auth/me` | Qualquer usuário autenticado (`CISO`, `RISK_ANALYST`, `AUDITOR`, `SECURITY_OPERATOR`) | Retorna o perfil atualizado do usuário autenticado via JWT |

### Aplicações (`/api/applications`)

| Método | Rota | Perfis autorizados | Finalidade |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/applications` | Todos os 4 perfis | Lista aplicações ativas ordenadas por nome |
| `GET` | `/api/applications/{id}` | Todos os 4 perfis | Consulta uma aplicação ativa pelo UUID |
| `POST` | `/api/applications` | `CISO`, `RISK_ANALYST`, `SECURITY_OPERATOR` | Cadastra aplicação validando unicidade de `code` e `criticalVulnerabilities <= totalVulnerabilities` |
| `PUT` | `/api/applications/{id}` | `CISO`, `RISK_ANALYST`, `SECURITY_OPERATOR` | Atualiza dados cadastrais e indicadores da aplicação ativa |
| `DELETE` | `/api/applications/{id}` | **Exclusivo `CISO`** | Executa inativação lógica (`active = false`) preservando avaliações históricas |

### Avaliações de Risco (`/api/assessments`)

| Método | Rota | Perfis autorizados | Finalidade |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/assessments/applications/{applicationId}` | `CISO`, `RISK_ANALYST` | Executa avaliação oficial (RPI, `initialPriority`, regras `R1`–`R4`, *snapshot* e `criteriaBreakdown`) |
| `POST` | `/api/assessments` | `CISO`, `RISK_ANALYST` | Executa avaliação oficial informando `applicationId` e `assessedBy` opcional no corpo |
| `GET` | `/api/assessments/{id}` | `CISO`, `RISK_ANALYST`, `AUDITOR` | Busca avaliação completa por UUID |
| `GET` | `/api/assessments/applications/{applicationId}` | `CISO`, `RISK_ANALYST`, `AUDITOR` | Retorna histórico de avaliações da aplicação (mais recente primeiro) |
| `GET` | `/api/assessments/applications/{applicationId}/latest` | Todos os 4 perfis *(inclui `SECURITY_OPERATOR`)* | Retorna a avaliação mais recente da aplicação ativa (`404` se não avaliada) |

### Gerenciamento de Usuários (`/api/users`)

Toda a rota `/api/users/**` exige `ROLE_CISO` tanto em `SecurityConfig` quanto via `@PreAuthorize("hasRole('CISO')")` em `UserController`:

| Método | Rota | Perfil autorizado | Finalidade e regras |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | `CISO` | Lista todos os usuários (`id`, `name`, `email`, `role`, `active`, `createdAt`) ordenados por `createdAt DESC, name ASC` — **nunca retorna senha/hash** |
| `GET` | `/api/users/{id}` | `CISO` | Consulta detalhes de um usuário pelo UUID |
| `POST` | `/api/users` | `CISO` | Cadastro administrativo (`name`, `email`, `password` 8–128 chars, `role`); aplica BCrypt e valida unicidade de e-mail (`409`) |
| `PUT` | `/api/users/{id}` | `CISO` | Edita **apenas `name` e `role`** (e-mail imutável); bloqueia remoção do próprio perfil `CISO` ou do último `CISO` ativo (`400`) |
| `PATCH` | `/api/users/{id}/status` | `CISO` | Ativa ou inativa logicamente (`{ "active": boolean }`); bloqueia inativação da própria conta e do último `CISO` ativo (`400`) |

---

## 10. Autenticação JWT e Regras de Autorização RBAC

### Fluxo JWT stateless
1. **Hash de senha:** `PasswordConfig` expõe `BCryptPasswordEncoder`; senhas nunca trafegam em respostas HTTP.
2. **Emissão do token (`JwtService`):** após autenticação via `AuthenticationManager` e verificação de `active == true`, o token é assinado com HMAC-SHA256 usando `JWT_SECRET` contendo `sub` (e-mail), `userId`, `email`, `name`, `role`, `iat` e `exp`.
3. **Validação por requisição (`JwtAuthenticationFilter`):** extrai o cabeçalho `Authorization: Bearer <token>`, valida assinatura, expiração e status ativo da conta via `CustomUserDetailsService` (que converte o `UserRole` em authority `ROLE_<PERFIL>`).
4. **Respostas padronizadas de segurança (`SecurityConfig`):**
   - Token ausente, inválido ou expirado → **HTTP `401 Unauthorized`** em JSON (`ErrorResponse`).
   - Usuário autenticado sem perfil adequado → **HTTP `403 Forbidden`** em JSON (`ErrorResponse`).

### Regras RBAC e salvaguardas de domínio
- **Autorização em duas camadas:** controle global de rotas em `SecurityConfig` (`/api/auth/login`, `/api/auth/register` e `/api/health` públicos; `/api/users/**` restrito a `ROLE_CISO`; demais `/api/**` autenticados) combinado com `@EnableMethodSecurity` e `@PreAuthorize` nos controllers.
- **Proteções de integridade em `UserService`:**
  - Não existe alteração de e-mail em `PUT /api/users/{id}`.
  - O `CISO` autenticado não pode inativar a própria conta nem alterar o próprio perfil para fora de `CISO`.
  - Não é permitido inativar nem alterar o perfil do último `CISO` ativo do sistema (`countByRoleAndActiveTrue(UserRole.CISO) <= 1`).
- **Proteções de integridade em `ApplicationService`:** `criticalVulnerabilities <= totalVulnerabilities` obrigatório no cadastro e edição; exclusão lógica (`DELETE`) restrita ao `CISO`.

---

## 11. Seed de Usuários Iniciais (`LocalUserSeeder`)

Para ambientes locais ou demonstrações que precisem iniciar com contas pré-criadas sem expor senhas no código ou em migrations, o componente [`LocalUserSeeder`](src/main/java/br/com/sadseguranca/config/LocalUserSeeder.java) é executado na inicialização **somente quando o perfil Spring `local` ou `dev` estiver ativo**.

### Funcionamento
- Pode criar até **1 usuário para cada perfil** (`CISO`, `RISK_ANALYST`, `AUDITOR`, `SECURITY_OPERATOR`).
- Codifica todas as senhas com **BCrypt**.
- É **idempotente**: verifica existência prévia por `findByEmailIgnoreCase`; se o e-mail já existir no banco, não duplica nem sobrescreve.
- **Sem senhas padrão:** caso alguma das 3 variáveis de um perfil esteja vazia ou ausente, um `WARN` é registrado no log e apenas aquele perfil é ignorado.

### Variáveis de ambiente do seed

| Perfil (`UserRole`) | Nome | E-mail | Senha |
| :--- | :--- | :--- | :--- |
| `CISO` | `SEED_CISO_NAME` | `SEED_CISO_EMAIL` | `SEED_CISO_PASSWORD` |
| `RISK_ANALYST` | `SEED_RISK_ANALYST_NAME` | `SEED_RISK_ANALYST_EMAIL` | `SEED_RISK_ANALYST_PASSWORD` |
| `AUDITOR` | `SEED_AUDITOR_NAME` | `SEED_AUDITOR_EMAIL` | `SEED_AUDITOR_PASSWORD` |
| `SECURITY_OPERATOR` | `SEED_SECURITY_OPERATOR_NAME` | `SEED_SECURITY_OPERATOR_EMAIL` | `SEED_SECURITY_OPERATOR_PASSWORD` |

### Exemplo de ativação em PowerShell (apenas placeholders fictícios)

```powershell
$env:SPRING_PROFILES_ACTIVE="local"

$env:SEED_CISO_NAME="CISO Local"
$env:SEED_CISO_EMAIL="ciso@exemplo.local"
$env:SEED_CISO_PASSWORD="<defina-uma-senha-forte-ciso>"

$env:SEED_RISK_ANALYST_NAME="Analista de Riscos Local"
$env:SEED_RISK_ANALYST_EMAIL="analista@exemplo.local"
$env:SEED_RISK_ANALYST_PASSWORD="<defina-uma-senha-forte-analista>"

$env:SEED_AUDITOR_NAME="Auditor Local"
$env:SEED_AUDITOR_EMAIL="auditor@exemplo.local"
$env:SEED_AUDITOR_PASSWORD="<defina-uma-senha-forte-auditor>"

$env:SEED_SECURITY_OPERATOR_NAME="Operador de Seguranca Local"
$env:SEED_SECURITY_OPERATOR_EMAIL="operador@exemplo.local"
$env:SEED_SECURITY_OPERATOR_PASSWORD="<defina-uma-senha-forte-operador>"

mvn spring-boot:run
```

---

## 12. Documentação Relacionada

- **Modelo de Decisão do Aegis:** especificação detalhada da normalização dos 8 indicadores, fórmula WSM/RPI, pesos da metodologia `1.0.0`, `criteriaBreakdown`, faixas `P1`–`P4`, regras determinísticas `R1`–`R4` e rastreabilidade por *snapshot* em [`../docs/MODELO-DE-DECISAO.md`](../docs/MODELO-DE-DECISAO.md).
- **Guia de Instalação e Avaliação da Plataforma:** instruções passo a passo de ambiente, frontend e roteiro de testes em [`../README.md`](../README.md).
