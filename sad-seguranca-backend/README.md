# SAD-Segurança — Backend

Backend do **SAD-Segurança** (Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação).

Este serviço é responsável pela persistência do portfólio de aplicações, controle de versões de metodologia de risco, ponderação de pesos de indicadores (WSM), regras de salvaguarda, perfis de clusterização (K-Means), histórico imutável de avaliações de risco e registro de simulações.

---

## 1. Tecnologias Utilizadas

- **Java**: 21 (LTS)
- **Spring Boot**: 3.3.5
- **Spring Web**: Camada REST e MVC
- **Spring Data JPA & Hibernate**: Persistência relacional com validação estrita de schema (`validate`)
- **PostgreSQL**: SGBD Relacional principal com suporte a UUID, JSONB e integridade referencial
- **Flyway**: Versionamento e migração automatizada do banco de dados
- **Bean Validation (Hibernate Validator)**: Validação de regras e restrições de integridade em nível de aplicação
- **Maven**: Gerenciamento de dependências e build

---

## 2. Arquitetura e Estrutura de Pacotes

O backend adota o padrão de **Monólito Modular**, preparado para acomodar os módulos de aplicações, avaliação de riscos, regras, simulações, análises estatísticas e autenticação:

```text
sad-seguranca-backend/
├── src/
│   ├── main/
│   │   ├── java/br/com/sadseguranca/
│   │   │   ├── config/          # Configurações gerais (CORS, WebMvc, Beans)
│   │   │   ├── controller/      # Endpoints REST (ex: HealthController)
│   │   │   ├── dto/             # Objetos de transferência de dados (Records)
│   │   │   ├── entity/          # Entidades JPA com mapeamento para PostgreSQL
│   │   │   ├── enums/           # Enumerações de domínio (UserRole, PriorityLevel, etc.)
│   │   │   ├── exception/       # Exceções de negócio e GlobalExceptionHandler
│   │   │   ├── mapper/          # Mapeadores Entity <-> DTO
│   │   │   ├── repository/      # Interfaces Spring Data JPA Repositories
│   │   │   ├── service/         # Serviços de domínio com regras de negócio e transações
│   │   │   └── SadSegurancaApplication.java
│   │   └── resources/
│   │       ├── db/migration/    # Scripts SQL versionados do Flyway (V1 a V12)
│   │       └── application.yml  # Configurações do Spring Boot e DataSource
│   └── test/
│       └── java/br/com/sadseguranca/ # Testes de integração de contexto, Flyway e regras
├── pom.xml
└── README.md
```

---

## 3. Modelo do Banco de Dados e Migrations

A evolução da base de dados é 100% gerenciada pelo **Flyway**, garantindo reprodutibilidade e rastreabilidade:

| Migration | Tabela / Objeto | Descrição |
| :--- | :--- | :--- |
| `V1__create_users.sql` | `users` | Gestão de usuários e perfis (`CISO`, `RISK_ANALYST`, `AUDITOR`, `SECURITY_OPERATOR`). |
| `V2__create_applications.sql` | `applications` | Cadastro do portfólio de aplicações e métricas de risco atuais. |
| `V3__create_methodology_versions.sql` | `methodology_versions` | Versionamento de metodologias de cálculo de risco. |
| `V4__create_risk_weights.sql` | `risk_weights` | Pesos ponderados por indicador para cada versão da metodologia. |
| `V5__create_risk_rules.sql` | `risk_rules` | Regras de salvaguarda vinculadas à versão metodológica. |
| `V6__create_clusters.sql` | `clusters` | Perfis de clusterização (K-Means) com centróides em formato `JSONB`. |
| `V7__create_risk_assessments.sql` | `risk_assessments` | Histórico imutável de avaliações de risco geradas (score RPI e Prioridade). |
| `V8__create_assessment_indicators.sql` | `assessment_indicators` | Snapshot dos indicadores no momento exato da avaliação (relação 1:1 com PK/FK). |
| `V9__create_assessment_rules.sql` | `assessment_rules` | Registro das regras de salvaguarda disparadas durante a avaliação. |
| `V10__create_simulations.sql` | `simulations` | Histórico de simulações de impacto de risco (What-if). |
| `V11__create_simulation_indicators.sql` | `simulation_indicators` | Indicadores simulados da aplicação (relação 1:1 com PK/FK). |
| `V12__seed_initial_methodology_and_rules.sql` | Dados Iniciais | Carga da metodologia `1.0.0`, pesos ponderados (soma = 1.0) e regras `R1` a `R4`. |

### Metodologia Inicial (1.0.0) e Pesos Cadastrados

A metodologia inicial está calibrada com os pesos:
- `critical_vulnerabilities`: **0.2500** (25%)
- `business_criticality`: **0.2000** (20%)
- `data_sensitivity`: **0.1500** (15%)
- `internet_exposure`: **0.1000** (10%)
- `total_vulnerabilities`: **0.1000** (10%)
- `incident_history`: **0.1000** (10%)
- `days_since_last_audit`: **0.0500** (5%)
- `user_count`: **0.0500** (5%)
- **Soma Total**: **1.0000** (100%)

### Regras de Salvaguarda Cadastradas (Frontend Compatibility)

1. **R1 (Hard Stop LGPD)**: Aplicações expostas à Internet com dados `RESTRITO_LGPD` e vulnerabilidades críticas ativas são forçadas diretamente para prioridade máxima **P1**.
2. **R2 (Audit overdue)**: Aplicações com criticidade de negócio `VITAL` e mais de 180 dias sem auditoria formal têm sua prioridade elevada em um nível (**P4 → P3 → P2 → P1**).
3. **R3 (Low impact)**: Aplicações de rede interna com dados `PUBLICO` e até 100 usuários têm prioridade limitada no teto **P4**, preservando verba operacional.
4. **R4 (Technical debt)**: Aplicações com 15 ou mais vulnerabilidades totais geram alerta de dívida técnica e ampla superfície de exposição.

---

## 4. Configuração de Variáveis de Ambiente

O acesso ao PostgreSQL é configurado via variáveis de ambiente, sem expor credenciais fixas no código:

| Variável | Descrição | Valor Padrão (Local) |
| :--- | :--- | :--- |
| `DB_URL` | URL JDBC de conexão com o banco | `jdbc:postgresql://localhost:5432/sad_seguranca` |
| `DB_USERNAME` | Usuário do PostgreSQL | `postgres` |
| `DB_PASSWORD` | Senha do PostgreSQL | `postgres` |

---

## 5. Como Executar Localmente

### Pré-requisitos
- **Java 21** ou superior instalado (`java -version`)
- **Maven 3.9+** instalado (`mvn -version`)
- **PostgreSQL 15+** em execução (`localhost:5432`)

### Passo 1: Criar o Banco de Dados
Acesse o terminal do PostgreSQL e crie o banco `sad_seguranca`:

```bash
# Via psql
psql -U postgres -h localhost -c "CREATE DATABASE sad_seguranca;"
```

### Passo 2: Configurar as Variáveis de Ambiente (Opcional se utilizar os valores padrão)

No PowerShell (Windows):
```powershell
$env:DB_URL="jdbc:postgresql://localhost:5432/sad_seguranca"
$env:DB_USERNAME="postgres"
$env:DB_PASSWORD="sua_senha_aqui"
```

No Bash (Linux / macOS):
```bash
export DB_URL="jdbc:postgresql://localhost:5432/sad_seguranca"
export DB_USERNAME="postgres"
export DB_PASSWORD="sua_senha_aqui"
```

### Passo 3: Compilar e Executar os Testes
Para compilar o projeto, executar todas as migrations do Flyway e rodar os testes de integração e validação de schema:

```bash
mvn clean test
```

### Passo 4: Iniciar a Aplicação
Para rodar a aplicação Spring Boot:

```bash
mvn spring-boot:run
```

A aplicação subirá na porta **8080**.

### Passo 5: Testar o Endpoint de Saúde
No terminal ou navegador:

```bash
curl http://localhost:8080/api/health
```

Resposta esperada:
```json
{
  "service": "sad-seguranca-backend",
  "stage": "ETAPA_01_INITIAL_STRUCTURE",
  "status": "UP",
  "timestamp": "2026-11-03T..."
}
```
