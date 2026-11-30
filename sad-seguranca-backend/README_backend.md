# SAD-Segurança — Backend

API e motor oficial de decisão do **SAD-Segurança** (*Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação*).

Este serviço é responsável pelo gerenciamento cadastral do portfólio de aplicações corporativas, pelo cálculo oficial e auditável do **RPI (*Risk Priority Index*)**, pela aplicação do motor de regras determinísticas de salvaguarda (**R1 a R4**), pelo controle de versões de metodologia e pela preservação de um histórico imutável de avaliações com *snapshot* integral dos indicadores avaliados.

---

## 1. Visão Geral e Propósito Decisório

Organizações frequentemente mantêm dezenas ou centenas de aplicações com diferentes níveis de exposição, criticidade para o negócio, sensibilidade de dados e passivos de vulnerabilidades. Decisões puramente intuitivas tendem a priorizar apenas o volume bruto de falhas ou a urgência percebida de momento, gerando desperdício de esforço operacional.

Para resolver esse problema, o **SAD-Segurança** adota um **modelo de decisão híbrido**, combinando:

1. **Avaliação Quantitativa Multicritério — WSM (*Weighted Sum Model*)**: sintetiza oito indicadores heterogêneos em um índice único contínuo (**RPI**, de `0,0` a `100,0`), permitindo ranquear e comparar aplicações objetivamente.
2. **Motor de Regras Determinísticas de Salvaguarda (`R1` a `R4`)**: atua como camada de governança sobre o resultado quantitativo, impedindo que a compensação linear do WSM mascare situações críticas inaceitáveis (como dados regulados pela LGPD expostos na Internet com falhas críticas) ou desperdice recursos em ativos internos de baixo impacto.
3. **Rastreabilidade por *Snapshot* e Versão Metodológica**: cada avaliação registra em tabela própria (`assessment_indicators`) o retrato exato dos oito indicadores no momento da avaliação, vinculado à versão da metodologia (`methodology_versions`) utilizada, garantindo que alterações cadastrais posteriores não distorçam avaliações históricas já emitidas.

---

## 2. Tecnologias Utilizadas

- **Java 21 (LTS)** e **Spring Boot 3.3.5**
- **Spring Web (REST MVC)** e **Bean Validation** (`jakarta.validation`)
- **Spring Data JPA / Hibernate** com validação estrita de schema (`ddl-auto: validate`)
- **PostgreSQL** (persistência relacional com suporte a `UUID` e `JSONB`)
- **Flyway** (migrations versionadas `V1` a `V13`)
- **JUnit 5 / Mockito / MockMvc** (testes unitários e de integração)
- **Maven** (build e gestão de dependências)

---

## 3. Fundamentação Quantitativa: WSM, Normalização, RPI e Regras

### 3.1. Por que normalizar os indicadores?

Os oito indicadores de entrada possuem naturezas e escalas completamente distintas (contagens absolutas de vulnerabilidades, categorias qualitativas como `VITAL`, valores booleanos e volume de usuários na casa de dezenas de milhares). Somá-los diretamente produziria distorção severa em favor das variáveis de maior magnitude numérica (como quantidade de usuários).

Por isso, antes da ponderação, cada critério é convertido para uma escala adimensional comum no intervalo **`[0,0 , 1,0]`**, onde `0,0` representa ausência de contribuição ao risco naquele critério e `1,0` representa o patamar máximo ou teto de saturação definido pela metodologia.

### 3.2. Normalização dos 8 Critérios e Justificativas

| Código do Indicador (`indicatorCode`) | Tipo / Domínio | Regra de Normalização (`Iᵢ ∈ [0, 1]`) | Justificativa Metodológica |
| :--- | :--- | :--- | :--- |
| `critical_vulnerabilities` | Inteiro (`>= 0`) | `min(valor / 5, 1,0)` | A saturação em **5 falhas críticas** evita que valores extremos (ex.: 40 falhas) comprimam o peso dos demais critérios; a partir de 5 vulnerabilidades críticas, a exposição já é considerada máxima neste eixo. |
| `business_criticality` | `BAIXA`, `MEDIA`, `ALTA`, `VITAL` | `BAIXA = 0,25`, `MEDIA = 0,50`, `ALTA = 0,75`, `VITAL = 1,00` | Mapeia em escala linear crescente o impacto potencial de uma parada ou comprometimento sobre a continuidade dos negócios. |
| `data_sensitivity` | `PUBLICO`, `INTERNO`, `CONFIDENCIAL`, `RESTRITO_LGPD` | `PUBLICO = 0,25`, `INTERNO = 0,50`, `CONFIDENCIAL = 0,75`, `RESTRITO_LGPD = 1,00` | Reflete o ônus jurídico, regulatório e reputacional caso haja vazamento ou acesso indevido aos dados tratados pela aplicação. |
| `internet_exposure` | Booleano (`true` / `false`) | `true = 1,00`, `false = 0,00` | Critério binário de exposição de superfície: aplicações diretamente acessíveis pela Internet possuem vetor imediato de ataque externo. |
| `total_vulnerabilities` | Inteiro (`>= 0`) | `min(valor / 25, 1,0)` | Captura o passivo geral de segurança e a amplitude da superfície de ataque, saturando a escala em **25 vulnerabilidades totais**. |
| `incident_history` | Inteiro (`>= 0`) | `min(valor / 4, 1,0)` | Histórico recorrente de falhas (teto em **4 incidentes**) sinaliza controles frágeis ou exposição persistente ao longo do tempo. |
| `days_since_last_audit` | Inteiro (`>= 0`) | `min(valor / 365, 1,0)` | Mede o *drift* de conformidade de maneira proporcional ao intervalo sem revisão independente, atingindo o máximo após **1 ano (365 dias)** sem auditoria. |
| `user_count` | Inteiro (`>= 0`) | `>= 50.000 → 1,00`<br>`>= 10.000 → 0,75`<br>`>= 1.000 → 0,50`<br>`>= 100 → 0,25`<br>`< 100 → 0,10` | Faixas logarítmicas por ordem de grandeza evitam que diferenças pequenas em bases massivas distorçam o índice, mantendo impacto proporcional ao alcance operacional. |

---

### 3.3. Modelo de Soma Ponderada (WSM) e Cálculo do RPI

Após a normalização, o **RPI (*Risk Priority Index*)** é obtido pelo **Modelo de Soma Ponderada (*Weighted Sum Model* — WSM)**, multiplicado por `100`, limitado ao intervalo `[0,0 , 100,0]` e arredondado para **1 casa decimal** (`HALF_UP`):

```text
RPI = arredondamento_1( lim_[0,100]( ( Σ (Iᵢ × wᵢ) ) × 100 ) )
```

onde `Iᵢ` é o valor normalizado do critério `i` e `wᵢ` é o peso oficial vinculado à versão da metodologia (`Σ wᵢ = 1,0000`).

#### Distribuição de Pesos na Metodologia Inicial (`1.0.0`)

| Critério | Peso (`wᵢ`) | Participação no RPI | Justificativa da Ponderação |
| :--- | :---: | :---: | :--- |
| Vulnerabilidades Críticas (`critical_vulnerabilities`) | `0,2500` | **25%** | Principal vetor técnico explorável de impacto imediato. |
| Criticidade do Negócio (`business_criticality`) | `0,2000` | **20%** | Determina a severidade operacional e financeira de uma eventual indisponibilidade. |
| Sensibilidade dos Dados (`data_sensitivity`) | `0,1500` | **15%** | Pondera o risco regulatório (LGPD) e de sigilo corporativo. |
| Exposição à Internet (`internet_exposure`) | `0,1000` | **10%** | Amplifica significativamente a alcançabilidade por atacantes externos. |
| Vulnerabilidades Totais (`total_vulnerabilities`) | `0,1000` | **10%** | Representa o volume agregado da dívida técnica de segurança. |
| Histórico de Incidentes (`incident_history`) | `0,1000` | **10%** | Evidencia vulnerabilidade prática já materializada anteriormente. |
| Dias desde a Última Auditoria (`days_since_last_audit`) | `0,0500` | **5%** | Mede defasagem de governança sem sobrepor falhas técnicas ativas. |
| Quantidade de Usuários (`user_count`) | `0,0500` | **5%** | Diferencia o raio de alcance operacional em caso de falha. |
| **Total** | **`1,0000`** | **100%** | Equilíbrio entre risco técnico/exposição e impacto estrutural/governança. |

#### Decomposição Oficial por Critério (`criteriaBreakdown`)

Para permitir auditabilidade e transparência sem que o frontend precise recalcular fórmulas, cada avaliação retorna a lista `criteriaBreakdown` com os oito critérios calculados sobre o *snapshot* (`assessment_indicators`) e os pesos da metodologia vinculada à própria avaliação:
- `indicatorCode`: identificador do critério;
- `observedValue`: valor bruto capturado no momento da avaliação;
- `normalizedValue`: valor normalizado `Iᵢ` na escala `[0, 1]`;
- `weight`: peso `wᵢ` da versão metodológica utilizada;
- `contributionPoints`: contribuição individual `(Iᵢ × wᵢ × 100)`, mantida com **4 casas decimais** de precisão para que a soma das oito contribuições reproduza fielmente o RPI oficial quando arredondada para 1 casa decimal.

---

### 3.4. Faixas Quantitativas de Prioridade (`initialPriority`)

A partir do RPI calculado, o sistema atribui a prioridade quantitativa inicial:

| Prioridade | Faixa de RPI | Significado Operacional |
| :---: | :---: | :--- |
| **P1** | `RPI >= 75,0` | Risco crítico — resposta e remediação imediatas. |
| **P2** | `55,0 <= RPI < 75,0` | Risco alto — tratamento prioritário no ciclo atual. |
| **P3** | `35,0 <= RPI < 55,0` | Risco médio — planejamento em backlog técnico. |
| **P4** | `RPI < 35,0` | Risco baixo — monitoramento contínuo padrão. |

---

### 3.5. Motor de Regras Determinísticas de Salvaguarda (`R1` a `R4`)

Uma limitação conhecida do WSM puro é a **compensação linear**: notas baixas em critérios secundários podem reduzir o score médio e ocultar uma combinação perigosa, ou, inversamente, uma soma moderada pode recomendar esforço alto para um sistema irrelevante. Para corrigir essa limitação, o motor avalia **quatro regras explícitas** em ordem determinística de precedência, preservando `initialPriority` (antes das regras) e `priority` (prioridade final):

1. **R1 — *Hard Stop* LGPD (`FORCED_P1`)**
   - **Condição**: `internetExposed = true`, `dataSensitivity = RESTRITO_LGPD` e `criticalVulnerabilities >= 1`.
   - **Efeito**: força a prioridade final diretamente para **P1**.
   - **Justificativa**: combinação direta de dados pessoais restritos, acesso público e falha crítica explorável representa risco regulatório e de vazamento inaceitável, independentemente de outros indicadores favoráveis.
2. **R2 — Auditoria Vencida em Ativo Vital (`ELEVATED_PRIORITY`)**
   - **Condição**: `businessCriticality = VITAL` e `daysSinceLastAudit > 180`.
   - **Efeito**: eleva a prioridade em **1 faixa** (`P4 → P3 → P2 → P1`, com teto em `P1`).
   - **Justificativa**: como o peso quantitativo de auditoria é de apenas 5%, o WSM isolado não puniria suficientemente a falta de revisão periódica em um sistema vital para o negócio.
3. **R3 — Baixo Impacto Operacional (`FORCED_P4`)**
   - **Condição**: `internetExposed = false`, `dataSensitivity = PUBLICO` e `userCount <= 100`.
   - **Efeito**: limita a prioridade final ao teto **P4**, **exceto** se a regra `R1` tiver sido acionada.
   - **Justificativa**: evita dispersão de orçamento e esforço da equipe de segurança em sistemas internos isolados de alcance restrito e sem dados sensíveis.
4. **R4 — Alerta de Dívida Técnica (`TECHNICAL_DEBT_ALERT`)**
   - **Condição**: `totalVulnerabilities >= 15`.
   - **Efeito**: ativa `technicalDebtAlert = true` e registra o alerta `R4`, **sem alterar a prioridade final**.
   - **Justificativa**: sinaliza ampla superfície de ataque e necessidade de saneamento estrutural no backlog, sem distorcer a urgência de incidentes críticos imediatos.

---

## 4. Arquitetura e Banco de Dados

O backend segue uma estrutura modular organizada em `br.com.sadseguranca`:

- `controller/`: endpoints REST (`/api/applications`, `/api/assessments`, `/api/health`).
- `service/`: regras de negócio (`ApplicationService`, `RiskCalculationService`, `RiskRuleEngineService`, `RiskAssessmentService`, `MethodologyService`).
- `entity/` e `repository/`: entidades JPA e repositórios Spring Data.
- `dto/` e `mapper/`: contratos de API (*records*) e mapeadores isolados do domínio.
- `exception/`: tratamento centralizado de erros (`GlobalExceptionHandler`) padronizado via `ErrorResponse`.

### Consistência Cadastral de Vulnerabilidades
No cadastro e na edição de aplicações (`ApplicationService`), o backend valida que **`criticalVulnerabilities <= totalVulnerabilities`**, rejeitando payloads inconsistentes com HTTP `400 Bad Request` (`BusinessException`), garantindo coerência semântica dos indicadores antes de qualquer avaliação.

### Migrations Gerenciadas pelo Flyway (`V1` a `V13`)

| Migration | Tabela / Objetivo |
| :--- | :--- |
| `V1__create_users.sql` | Tabela `users` com perfis de acesso (`CISO`, `RISK_ANALYST`, `AUDITOR`, `SECURITY_OPERATOR`). |
| `V2__create_applications.sql` | Tabela `applications` com os 8 indicadores cadastrais e controle de exclusão lógica (`active`). |
| `V3__create_methodology_versions.sql` | Versionamento das metodologias de risco (`methodology_versions`). |
| `V4__create_risk_weights.sql` | Pesos dos critérios associados a cada versão metodológica (`risk_weights`). |
| `V5__create_risk_rules.sql` | Catálogo das regras vinculadas à metodologia (`risk_rules`). |
| `V6__create_clusters.sql` | Estrutura de perfis K-Means e centróides em `JSONB` (`clusters`). |
| `V7__create_risk_assessments.sql` | Registro histórico imutável de avaliações (`risk_assessments`). |
| `V8__create_assessment_indicators.sql` | *Snapshot* 1:1 dos 8 indicadores no instante da avaliação (`assessment_indicators`). |
| `V9__create_assessment_rules.sql` | Regras efetivamente disparadas em cada avaliação (`assessment_rules`). |
| `V10__create_simulations.sql` | Estrutura de registro de simulações (*What-If*). |
| `V11__create_simulation_indicators.sql` | Indicadores simulados vinculados à simulação. |
| `V12__seed_initial_methodology_and_rules.sql` | Carga inicial da metodologia `1.0.0`, pesos (`soma = 1,0000`) e regras `R1`–`R4`. |
| `V13__add_initial_priority_and_technical_debt_to_risk_assessments.sql` | Adiciona `initial_priority` e `technical_debt_alert` em `risk_assessments`. |

---

## 5. Principais Endpoints REST

CORS configurado para aceitar o frontend em `http://localhost:4200`.

### Aplicações (`/api/applications`)
- `GET /api/applications` — lista aplicações ativas ordenadas por nome.
- `GET /api/applications/{id}` — busca aplicação ativa por UUID.
- `POST /api/applications` — cadastra nova aplicação (valida unicidade de código e `criticalVulnerabilities <= totalVulnerabilities`).
- `PUT /api/applications/{id}` — atualiza dados cadastrais e indicadores da aplicação ativa.
- `DELETE /api/applications/{id}` — realiza inativação lógica (`active = false`), preservando o histórico de avaliações.

### Avaliações de Risco (`/api/assessments`)
- `POST /api/assessments/applications/{applicationId}` — executa avaliação oficial completa (RPI, `initialPriority`, regras `R1`–`R4`, *snapshot* e `criteriaBreakdown`).
- `POST /api/assessments` — executa avaliação oficial informando `applicationId` e `assessedBy` opcional no corpo da requisição.
- `GET /api/assessments/{id}` — consulta avaliação pelo UUID, incluindo `criteriaBreakdown` e regras acionadas.
- `GET /api/assessments/applications/{applicationId}` — retorna o histórico de avaliações da aplicação (mais recente primeiro).
- `GET /api/assessments/applications/{applicationId}/latest` — retorna a avaliação mais recente da aplicação ativa (`404` caso nunca tenha sido avaliada).

### Saúde do Serviço
- `GET /api/health` — verifica disponibilidade da API.

---

## 6. Configuração e Execução Local

### Pré-requisitos
- **Java 21+** (`java -version`)
- **Maven 3.9+** (`mvn -version`)
- **PostgreSQL 15+** em execução na porta `5432`

### Variáveis de Ambiente

| Variável | Descrição | Valor Padrão |
| :--- | :--- | :--- |
| `DB_URL` | URL JDBC do PostgreSQL | `jdbc:postgresql://localhost:5432/sad_seguranca` |
| `DB_USERNAME` | Usuário do banco de dados | `postgres` (em `src/test`) |
| `DB_PASSWORD` | Senha do banco de dados | `postgres` (em `src/test`) |
| `JWT_SECRET` | Chave secreta para assinatura HMAC-SHA256 dos tokens JWT (obrigatória; mínimo de 32 bytes/caracteres em UTF-8) | *Obrigatória em runtime* (placeholder de teste em `src/test`) |
| `JWT_EXPIRATION_MS` | Tempo de expiração do token JWT em milissegundos (opcional) | `28800000` (8 horas; `3600000` em `src/test`) |

*(No ambiente principal em `application.yml`, `DB_USERNAME`, `DB_PASSWORD` e `JWT_SECRET` são obrigatórias e lidas exclusivamente das variáveis de ambiente; a ausência de `JWT_SECRET` ou o uso de uma chave inferior a 32 bytes impede a inicialização da aplicação).*

### Passo a Passo

1. **Criar o banco de dados no PostgreSQL**:
   ```bash
   psql -U postgres -h localhost -c "CREATE DATABASE sad_seguranca;"
   ```

2. **Definir as variáveis de ambiente** (exemplo em PowerShell):
   ```powershell
   $env:DB_URL="jdbc:postgresql://localhost:5432/sad_seguranca"
   $env:DB_USERNAME="postgres"
   $env:DB_PASSWORD="sua_senha_aqui"
   $env:JWT_SECRET="defina-uma-chave-secreta-com-pelo-menos-32-bytes"
   $env:JWT_EXPIRATION_MS="28800000"
   ```

3. **Executar os testes automatizados** (unitários, controllers e integração com Flyway/PostgreSQL):
   ```bash
   mvn clean test
   ```

4. **Iniciar a API na porta `8080`**:
   ```bash
   mvn spring-boot:run
   ```

5. **Validar a saúde da aplicação**:
   ```bash
   curl http://localhost:8080/api/health
   ```

### Seed de Usuários Iniciais (Perfis `local` e `dev`)

Para facilitar o uso em desenvolvimento local sem incluir senhas fixas em código ou migrations, a aplicação possui o inicializador idempotente `LocalUserSeeder`, executado **exclusivamente** quando o perfil Spring `local` ou `dev` é ativado explicitamente. Por padrão, nenhum perfil de seed é ativado (`spring.profiles.active` não é definido automaticamente), mantendo o seed desativado em produção e nos demais ambientes.

#### Regras de funcionamento
- Cria até 4 usuários iniciais, um para cada `UserRole` (`CISO`, `RISK_ANALYST`, `AUDITOR`, `SECURITY_OPERATOR`).
- Todas as senhas são codificadas exclusivamente com **BCrypt** (`PasswordEncoder`).
- A verificação de existência é feita por e-mail (`findByEmailIgnoreCase`), garantindo **idempotência** (usuários existentes não são duplicados nem sobrescritos).
- Se alguma variável obrigatória de um perfil estiver ausente ou vazia, um aviso (`WARN`) é registrado no log e apenas aquele perfil é ignorado, sem uso de senhas padrão.

#### Variáveis de Ambiente do Seed

| Perfil (`UserRole`) | Variável de Nome | Variável de E-mail | Variável de Senha |
| :--- | :--- | :--- | :--- |
| `CISO` | `SEED_CISO_NAME` | `SEED_CISO_EMAIL` | `SEED_CISO_PASSWORD` |
| `RISK_ANALYST` | `SEED_RISK_ANALYST_NAME` | `SEED_RISK_ANALYST_EMAIL` | `SEED_RISK_ANALYST_PASSWORD` |
| `AUDITOR` | `SEED_AUDITOR_NAME` | `SEED_AUDITOR_EMAIL` | `SEED_AUDITOR_PASSWORD` |
| `SECURITY_OPERATOR` | `SEED_SECURITY_OPERATOR_NAME` | `SEED_SECURITY_OPERATOR_EMAIL` | `SEED_SECURITY_OPERATOR_PASSWORD` |

*(Nenhuma variável de seed possui valor padrão no código ou no `application.yml`.)*

#### Exemplo de ativação em desenvolvimento local (PowerShell, valores fictícios)

```powershell
$env:SPRING_PROFILES_ACTIVE="local"

$env:SEED_CISO_NAME="CISO Exemplo"
$env:SEED_CISO_EMAIL="ciso.local@exemplo.local"
$env:SEED_CISO_PASSWORD="troque-por-uma-senha-forte-ciso"

$env:SEED_RISK_ANALYST_NAME="Analista de Risco Exemplo"
$env:SEED_RISK_ANALYST_EMAIL="analista.local@exemplo.local"
$env:SEED_RISK_ANALYST_PASSWORD="troque-por-uma-senha-forte-analista"

$env:SEED_AUDITOR_NAME="Auditor Exemplo"
$env:SEED_AUDITOR_EMAIL="auditor.local@exemplo.local"
$env:SEED_AUDITOR_PASSWORD="troque-por-uma-senha-forte-auditor"

$env:SEED_SECURITY_OPERATOR_NAME="Operador de Seguranca Exemplo"
$env:SEED_SECURITY_OPERATOR_EMAIL="operador.local@exemplo.local"
$env:SEED_SECURITY_OPERATOR_PASSWORD="troque-por-uma-senha-forte-operador"

mvn spring-boot:run
```

Alternativamente, o perfil pode ser informado diretamente na linha de comando:

```powershell
mvn spring-boot:run "-Dspring-boot.run.profiles=local"
```
