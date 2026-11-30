# Diagrama de Arquitetura do Sistema — SAD-Segurança

Este documento apresenta a arquitetura atual implementada do **SAD-Segurança** (*Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação*), evidenciando a separação de responsabilidades entre o **Frontend Angular**, o **Backend Spring Boot** e o **Banco de Dados PostgreSQL**, bem como a fronteira explícita entre os **cálculos oficiais executados no servidor** e as **análises complementares e simulações executadas localmente no navegador**.

---

## Diagrama de Arquitetura (Mermaid)

```mermaid
flowchart TB
    User["Usuário - Gestor de Segurança / Analista de Risco / Auditor"]

    subgraph FE ["Frontend Angular 19 — Camada de Apresentação e Análise Local (http://localhost:4200)"]
        direction TB

        subgraph FE_UI ["Telas e Guardas de Navegação"]
            direction LR
            LoginUI["LoginComponent (/login) - AuthService e authGuard (sessão local em localStorage)"]
            DashUI["DashboardComponent (/dashboard) - KPIs, Perfis K-Means, Lista, Cadastro/Edição e Disparo de Avaliação"]
            RepUI["ReportsComponent (/reports) - Dossiê Oficial, Top 3 Fatores, 8 Critérios, Regras R1-R4 e Plano de Ação"]
            SimUI["SimulationComponent (/simulation) - Simulação What-If Isolada em Memória"]
        end

        subgraph FE_CORE ["Serviços de Estado, Análise Local e Cliente HTTP"]
            direction TB
            DataSvc["ApplicationDataService - Estado Reativo da Carteira em Memória (BehaviorSubjects)"]
            AnalyticsSvc["AnalyticsEngineService - Processamento Local: K-Means (K=3, Vetor 4D) e Sumarização Estatística"]
            SimEngine["DecisionSupportService & RulesEngineService - Cálculo WSM e Regras Locais Exclusivos da Simulação What-If"]
            ApiSvc["ApplicationApiService - Cliente HTTP REST (HttpClient)"]
        end
    end

    subgraph BE ["Backend Spring Boot 3.3.5 / Java 21 — Núcleo Oficial de Decisão e API REST (http://localhost:8080/api)"]
        direction TB

        subgraph BE_CTRL ["Camada de Exposição REST (CORS localhost:4200 e GlobalExceptionHandler)"]
            direction LR
            AppCtrl["ApplicationController (/api/applications) - GET, POST, PUT, DELETE"]
            AssessCtrl["RiskAssessmentController (/api/assessments) - POST, GET /{id}, /applications/{id}, /latest"]
            HealthCtrl["HealthController (/api/health) - GET"]
        end

        subgraph BE_SVC ["Camada de Serviços, Cálculo Oficial e Regras de Negócio"]
            direction TB
            AppSvc["ApplicationService - CRUD Ativo, Unicidade de Código, Inativação Lógica e Validação Críticas <= Totais"]
            AssessSvc["RiskAssessmentService - Orquestração da Avaliação Oficial, Snapshot e Histórico Imutável"]
            MethodSvc["MethodologyService - Metodologia Ativa e Validação de Pesos"]
            CalcSvc["RiskCalculationService - Normalização [0,1], WSM/RPI Oficial e Decomposição criteriaBreakdown"]
            RuleSvc["RiskRuleEngineService - Motor Oficial das Regras de Salvaguarda R1 a R4"]
            Mappers["ApplicationMapper & RiskAssessmentMapper - Conversão Entidade <-> DTO"]
        end

        JpaRepo["Repositórios Spring Data JPA / Hibernate (ddl-auto validate) e Flyway (Migrations V1 a V13)"]
    end

    subgraph DB ["Banco de Dados Relacional — PostgreSQL (:5432 / sad_seguranca)"]
        direction LR
        TblApps[("applications - Aplicações Ativas e 8 Indicadores Cadastrais")]
        TblMethod[("methodology_versions, risk_weights, risk_rules - Versões, Pesos WSM e Catálogo de Regras")]
        TblAssess[("risk_assessments - Histórico Imutável: rpi_score, initial_priority, priority, technical_debt_alert")]
        TblSnap[("assessment_indicators - Snapshot 1:1 dos 8 Indicadores no Momento da Avaliação")]
        TblRules[("assessment_rules - Regras R1 a R4 Acionadas na Avaliação")]
    end

    %% Interação do usuário com as telas
    User -->|"Autenticação local simulada"| LoginUI
    User -->|"Cadastra, edita, inativa, filtra e solicita avaliação"| DashUI
    User -->|"Consulta dossiê oficial e exporta PDF"| RepUI
    User -->|"Ajusta sliders e testa cenários hipotéticos"| SimUI

    %% Fluxos internos do Frontend
    LoginUI -->|"Controla acesso às rotas protegidas"| DashUI
    DashUI <-->|"Lê carteira/KPIs/clusters e dispara ações"| DataSvc
    RepUI -->|"Consome avaliação oficial e monta síntese interpretativa do snapshot"| DataSvc
    SimUI <-->|"Envia rascunho em memória e recebe cenário simulado (sem persistir)"| DataSvc

    DataSvc <-->|"Executa localmente no navegador"| AnalyticsSvc
    DataSvc <-->|"Executa apenas para rascunhos What-If"| SimEngine
    DataSvc <-->|"Requisições assíncronas via RxJS"| ApiSvc

    %% Comunicação Frontend <-> Backend via REST/JSON
    ApiSvc <-->|"API REST / JSON (HTTP): CRUD de Aplicações"| AppCtrl
    ApiSvc <-->|"API REST / JSON (HTTP): Avaliações Oficiais e Consultas"| AssessCtrl

    %% Fluxos internos do Backend
    AppCtrl --> AppSvc
    AssessCtrl --> AssessSvc

    AssessSvc --> CalcSvc
    AssessSvc --> RuleSvc
    AssessSvc --> MethodSvc
    AppSvc --> Mappers
    AssessSvc --> Mappers

    AppSvc --> JpaRepo
    AssessSvc --> JpaRepo
    MethodSvc --> JpaRepo

    %% Persistência no PostgreSQL
    JpaRepo <-->|"SQL / JDBC"| TblApps
    JpaRepo <-->|"SQL / JDBC"| TblMethod
    JpaRepo <-->|"SQL / JDBC"| TblAssess
    JpaRepo <-->|"SQL / JDBC"| TblSnap
    JpaRepo <-->|"SQL / JDBC"| TblRules
```

---

## Explicação dos Componentes e das Relações

### 1. Interação do Usuário e Camada de Apresentação (Frontend Angular)
- O usuário acessa a aplicação Angular via navegador em `http://localhost:4200`. O acesso às rotas operacionais (`/dashboard`, `/simulation`, `/reports`) é protegido por `authGuard` e `AuthService`, utilizando sessões simuladas armazenadas localmente no `localStorage`.
- O **`DashboardComponent`** atua como ponto central de gestão da carteira: exibe KPIs, perfis de risco, filtros (incluindo aplicações não avaliadas), o formulário único de cadastro/edição (com validação cadastral de vulnerabilidades críticas ≤ totais) e ações para avaliar, reavaliar, editar, inativar, simular ou abrir o relatório de uma aplicação.
- O **`ReportsComponent`** exibe o relatório oficial de decisão utilizando exclusivamente os dados da avaliação oficial retornados pelo backend, incluindo a tabela detalhada dos 8 critérios (`criteriaBreakdown`), os 3 fatores determinantes de maior contribuição, o impacto das regras sobre a prioridade e o plano de ação derivado do *snapshot* oficial.
- O **`SimulationComponent`** permite ajustar indicadores em memória para testar cenários *What-If* de forma independente, sem persistir dados no backend e sem alterar o portfólio oficial em memória.

### 2. Comunicação Frontend ↔ Backend via API REST
- Toda comunicação externa ocorre pelo serviço **`ApplicationApiService`** via HTTP/JSON (`HttpClient`) para `http://localhost:8080/api`, com suporte a CORS configurado no backend (`WebConfig`):
  - **`ApplicationController` (`/api/applications`)**: operações `GET`, `POST`, `PUT` e `DELETE` para listagem, consulta por UUID, cadastro, atualização e inativação lógica de aplicações.
  - **`RiskAssessmentController` (`/api/assessments`)**: operações `POST` (execução de nova avaliação oficial) e `GET` (consulta por ID, histórico completo ou última avaliação de uma aplicação).
  - **`HealthController` (`/api/health`)**: verificação de disponibilidade do serviço.

### 3. Responsabilidades Oficiais do Backend (Spring Boot)
- **`ApplicationService`**: gerencia o ciclo de vida cadastral das aplicações ativas, garante unicidade de código funcional e valida a consistência entre vulnerabilidades críticas e totais (`criticalVulnerabilities <= totalVulnerabilities`).
- **`RiskAssessmentService`**: orquestra a avaliação oficial de risco de forma transacional:
  1. Obtém a metodologia ativa e seus pesos via **`MethodologyService`**;
  2. Aciona o **`RiskCalculationService`** para normalizar os 8 indicadores (`[0, 1]`), calcular o **RPI oficial** pelo método **WSM** (`0,0` a `100,0`) e classificar a prioridade inicial (`initialPriority`);
  3. Aciona o **`RiskRuleEngineService`** para aplicar sequencialmente as regras de salvaguarda **`R1` a `R4`**, determinando a prioridade final (`priority`) e o alerta de dívida técnica (`technicalDebtAlert`);
  4. Persiste o registro histórico imutável em `risk_assessments`, o retrato congelado (*snapshot*) dos 8 indicadores em `assessment_indicators` e as regras disparadas em `assessment_rules`;
  5. Na consulta (`GET`), reconstrói a decomposição oficial dos 8 critérios (`criteriaBreakdown`) exclusivamente a partir do *snapshot* da avaliação e dos pesos da versão metodológica vinculada.

### 4. Persistência no PostgreSQL
- O backend comunica-se com o banco PostgreSQL (`sad_seguranca`, porta `5432`) via Spring Data JPA / Hibernate (`ddl-auto: validate`), com versionamento estrutural gerenciado pelo **Flyway** (`V1` a `V13`).
- A separação entre `applications` (estado cadastral atual) e `risk_assessments` + `assessment_indicators` + `assessment_rules` (*snapshot* histórico de cada avaliação) assegura rastreabilidade e impede que edições cadastrais futuras corrompam avaliações passadas.

### 5. Processamento Analítico e Simulações Executadas Localmente no Frontend
Para manter clara a fronteira arquitetural entre responsabilidades do servidor e do cliente, os seguintes processamentos ocorrem **exclusivamente no navegador**, sem persistência no backend:
- **`AnalyticsEngineService`**: executa localmente a **sumarização estatística** da carteira (separando indicadores cadastrais gerais de métricas calculadas apenas sobre aplicações oficialmente avaliadas) e o algoritmo **K-Means (`K = 3`)** sobre vetores 4D normalizados, classificando a carteira nos perfis *Perimetral Crítico*, *Governança & LGPD* e *Operacional Estável*.
- **`DecisionSupportService` & `RulesEngineService`**: acionados por `ApplicationDataService.simulateApplication()` **somente dentro do módulo de simulação (*What-If*)** sobre uma cópia isolada do ativo, permitindo estimar em tempo real o impacto de mitigação sobre RPI, cluster e regras sem interferir nos resultados oficiais calculados pelo backend.
