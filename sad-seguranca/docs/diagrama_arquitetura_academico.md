# Arquitetura em Alto Nível — Versão Acadêmica (SAD-Segurança)

Esta segunda versão apresenta uma visão simplificada e de alto nível da arquitetura do **SAD-Segurança**, organizada em três áreas principais para facilitar a leitura e a inserção direta em páginas no formato A4 em trabalhos acadêmicos.

---

## Diagrama de Arquitetura (Mermaid)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'background': '#ffffff', 'primaryColor': '#ffffff', 'primaryTextColor': '#0f172a', 'lineColor': '#475569', 'edgeLabelBackground': '#ffffff', 'fontFamily': 'Arial, sans-serif' }}}%%
flowchart TB
    User(["Usuário - Gestor de Segurança / Analista"])

    subgraph FE ["1. Frontend — Angular 19"]
        direction LR
        FE_UI["Interface Web<br/>Dashboard, Cadastro e Relatórios"]
        FE_Local["Análises Locais (em Memória)<br/>Sumarização, K-Means e Simulação What-If"]
        FE_UI <-->|"Processamento local<br/>(sem persistência)"| FE_Local
    end

    subgraph BE ["2. Backend — Spring Boot / Java 21"]
        direction LR
        BE_Mgmt["Gerenciamento de Aplicações<br/>e Avaliações"]
        BE_Engine["Motor de Decisão Oficial<br/>Cálculo do RPI (WSM) e Regras R1–R4"]
        BE_Mgmt <-->|"Orquestração da avaliação"| BE_Engine
    end

    subgraph DB ["3. Banco de Dados — PostgreSQL"]
        direction LR
        DB_Portfolio[("Aplicações e Metodologia<br/>Cadastro, Pesos e Regras")]
        DB_Assessments[("Avaliações Oficiais<br/>RPI, Histórico e Snapshots")]
    end

    User -->|"Acesso via navegador"| FE_UI
    FE_UI <-->|"Comunicação via API REST (HTTP / JSON)"| BE_Mgmt
    BE_Mgmt <-->|"Leitura e persistência<br/>cadastral"| DB_Portfolio
    BE_Mgmt <-->|"Leitura e persistência<br/>de avaliações"| DB_Assessments

    %% Estilos visuais para fundo claro e alto contraste (A4)
    style FE fill:#eff6ff,stroke:#3b82f6,stroke-width:2px,color:#1e3a8a
    style BE fill:#ecfdf5,stroke:#10b981,stroke-width:2px,color:#065f46
    style DB fill:#fffbeb,stroke:#d97706,stroke-width:2px,color:#92400e

    style User fill:#f8fafc,stroke:#475569,stroke-width:1.5px,color:#0f172a
    style FE_UI fill:#ffffff,stroke:#60a5fa,stroke-width:1.5px,color:#0f172a
    style FE_Local fill:#ffffff,stroke:#60a5fa,stroke-width:1.5px,stroke-dasharray: 4 3,color:#0f172a
    style BE_Mgmt fill:#ffffff,stroke:#34d399,stroke-width:1.5px,color:#0f172a
    style BE_Engine fill:#ffffff,stroke:#34d399,stroke-width:1.5px,color:#0f172a
    style DB_Portfolio fill:#ffffff,stroke:#f59e0b,stroke-width:1.5px,color:#0f172a
    style DB_Assessments fill:#ffffff,stroke:#f59e0b,stroke-width:1.5px,color:#0f172a
```

---

## Justificativa da Organização Visual e das Escolhas Arquiteturais

- **Agrupamento em três camadas bem definidas**: separa visualmente a camada de apresentação e análise no cliente (**Frontend — Angular 19**, em azul suave), o núcleo oficial de decisão (**Backend — Spring Boot / Java 21**, em verde suave) e a camada de persistência (**Banco de Dados — PostgreSQL**, em âmbar suave), evitando subgrupos aninhados e excesso de blocos.
- **Alinhamento vertical com blocos horizontais internos (`direction LR`)**: reduz a altura total do fluxo sem alargar demais a figura, permitindo encaixe legível na largura útil de uma página A4 e eliminando cruzamentos de setas.
- **Fronteira explícita entre processamento local e oficial**: o bloco **Análises Locais** aparece com borda tracejada e ligado exclusivamente à interface no Frontend, sem ligação com o Backend. Isso deixa evidente que a sumarização estatística, o agrupamento K-Means e a simulação *What-If* ocorrem em memória no navegador e não geram persistência nem alteram avaliações oficiais.
- **Comunicação padronizada e enxuta**: toda integração cliente-servidor passa pela seta bidirecional **API REST**, e toda persistência transacional concentra-se entre o módulo de gerenciamento do Backend e os dois conjuntos lógicos do PostgreSQL (cadastro/metodologia e avaliações oficiais com histórico e *snapshots*).
- **Contraste para impressão e leitura acadêmica**: utilização de fundo branco nos nós internos, tipografia escura (`#0f172a`) e tons pastéis suaves nas bordas e áreas principais.
