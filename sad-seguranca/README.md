# SAD-Segurança — Frontend (Angular)

Interface analítica e operacional do **SAD-Segurança** (*Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação*), desenvolvida em **Angular 19**.

A aplicação permite gerenciar o portfólio de aplicações corporativas, acionar avaliações oficiais de risco na API Spring Boot, segmentar os ativos por perfis multivariados (**K-Means**), simular cenários hipotéticos (*What-If*) e gerar relatórios executivos completos com fatores determinantes e plano de ação fundamentado.

---

## 1. Separação entre Dados Oficiais e Análises/Simulações Locais

Um princípio estrutural deste frontend é a **integridade da decisão oficial**:

- **Fonte Oficial (Backend Spring Boot)**: o score **RPI**, a **prioridade inicial** (`initialPriority`), a **prioridade final** (`P1`–`P4`), o alerta de dívida técnica (`technicalDebtAlert`), as **regras acionadas (`R1`–`R4`)** e a **decomposição oficial dos oito critérios (`criteriaBreakdown`)** provêm exclusivamente das avaliações persistidas pela API. O frontend **nunca** recalcula pesos, normalizações ou contribuições oficiais a partir de dados cadastrais editados localmente.
- **Camada Analítica Complementar (Frontend)**: sobre a carteira carregada, o frontend executa **estatísticas descritivas** e o algoritmo de agrupamento **K-Means** para dar visão estrutural ao gestor, além de interpretar o *snapshot* oficial para montar os **Fatores Determinantes** e o **Plano de Ação e Mitigação** na tela de relatórios.
- **Isolamento da Simulação (*What-If*)**: o módulo de simulação opera sobre uma cópia profunda (*deep clone*) em memória, totalmente desacoplada da carteira oficial, permitindo experimentar mitigações sem alterar cadastros reais nem sobrescrever avaliações oficiais.

---

## 2. Métodos Quantitativos e Analíticos Utilizados

### 2.1. Agrupamento Multivariado por K-Means (`K = 3`)

#### Justificativa
Duas aplicações podem obter uma pontuação RPI semelhante por motivos completamente diferentes — por exemplo, um sistema exposto à Internet com vulnerabilidades críticas ativas versus um sistema interno com dados regulados pela LGPD e auditoria vencida. O algoritmo **K-Means** complementa o ranking unidimensional do RPI ao identificar **perfis estruturais semelhantes** na carteira, orientando o *como* atuar em cada grupo.

#### Vetorização e Cálculo Realizado
Cada aplicação é convertida em um **vetor 4D normalizado no intervalo `[0, 1]`**:

```text
x = [ v_crit_norm , crit_neg_norm , internet_exp , data_sens_norm ]
```

onde:
- `v_crit_norm = min(criticalVulnerabilities / 5, 1,0)` — intensidade de falhas críticas;
- `crit_neg_norm ∈ {0,25 ; 0,50 ; 0,75 ; 1,00}` — criticidade do negócio (`BAIXA` a `VITAL`);
- `internet_exp ∈ {0,0 ; 1,0}` — exposição direta à Internet (`false` / `true`);
- `data_sens_norm ∈ {0,25 ; 0,50 ; 0,75 ; 1,00}` — sensibilidade dos dados (`PUBLICO` a `RESTRITO_LGPD`).

O algoritmo:
1. Inicializa **3 centróides conceituais ancorados** (`[0,8 ; 1,0 ; 1,0 ; 0,9]`, `[0,2 ; 0,7 ; 0,0 ; 0,9]` e `[0,1 ; 0,3 ; 0,0 ; 0,25]`), garantindo estabilidade semântica nos rótulos entre execuções;
2. Associa iterativamente cada aplicação ao centróide mais próximo pela **Distância Euclidiana**: `d(x, μ) = √( Σ (xⱼ − μⱼ)² )`;
3. Recalcula os centróides pela média dos vetores alocados até convergência (limite de 30 iterações), formando três perfis:
   - **Perfil Perimetral Crítico**: exposição pública, falhas críticas ativas e alto impacto de negócio;
   - **Perfil Governança & LGPD**: sistemas internos com dados sensíveis/regulados e risco de conformidade;
   - **Perfil Operacional Estável**: ambiente interno, dados básicos e postura controlada.

---

### 2.2. Sumarização Estatística da Carteira

Para apoiar a leitura executiva do portfólio no Dashboard e na barra lateral, o motor analítico calcula **média**, **mediana**, **desvio padrão (`σ`)** e valores extremos (**mínimo** e **máximo**), com separação rigorosa entre aplicações avaliadas e não avaliadas:

- **Indicadores Cadastrais** (média/mediana de vulnerabilidades, percentual de exposição à Internet, média de dias sem auditoria, sistemas com dados sensíveis e distribuição por clusters K-Means): consideram **toda a carteira ativa**.
- **Métricas de Decisão Oficial** (média, mediana, desvio padrão, mínimo e máximo de RPI, além da contagem e barra proporcional `P1`–`P4`): consideram **exclusivamente aplicações que possuem avaliação oficial registrada** (`rpiScore !== null`), evitando distorções estatísticas ou classificação indevida de ativos não avaliados como `P4`.

---

### 2.3. Motor Local da Simulação (*What-If*) e Consistência

No módulo de simulação, ao movimentar os controles de entrada de uma aplicação, o frontend aplica localmente em memória a mesma formulação quantitativa do modelo oficial (**normalização dos 8 critérios**, **soma ponderada WSM** para o RPI e **regras de salvaguarda `R1`–`R4`**) e projeta o vetor simulado sobre os centróides K-Means calculados para a carteira. Isso permite antecipar se uma medida corretiva (como zerar vulnerabilidades críticas ou isolar o acesso à Internet) altera a faixa de prioridade ou muda o perfil de risco da aplicação antes de realizar alterações reais.

---

## 3. Funcionalidades Principais da Interface

| Rota | Tela | Funcionalidades Principais |
| :--- | :--- | :--- |
| `/dashboard` | **Dashboard Principal** | • KPIs consolidados da carteira, distribuição proporcional `P1`–`P4` e cards dos 3 perfis **K-Means** (com visualização sob demanda dos centróides).<br>• Tabela de aplicações com busca por **código, nome ou categoria** e filtro por prioridade (incluindo **`Não avaliadas`**).<br>• **Cadastro e Edição Unificados (Modal)**: contempla todos os indicadores da API, lista padronizada de categorias com preservação automática de categorias legadas e garantia de consistência (`criticalVulnerabilities <= totalVulnerabilities`, ajustando o total ao elevar as críticas e bloqueando redução do total abaixo das críticas).<br>• Fluxo **`Salvar Aplicação`** ou **`Salvar e Avaliar Risco`** (com tratamento independente caso o salvamento ocorra e apenas a avaliação falhe).<br>• Ações por linha: **`Avaliar`/`Reavaliar`**, **`Editar`**, **`Inativar`** (exclusão lógica), **`Simular`** e **`Detalhes`**. |
| `/simulation` | **Módulo de Simulação** | • Sliders e seletores para testar alterações de indicadores e presets rápidos (*Remediar Vulns Críticas*, *Blindar Perímetro*, *Auditoria Concluída*).<br>• Sincronização automática entre os controles de **Vulnerabilidades Críticas (`0–8`)** e **Vulnerabilidades Totais (`0–30`)** mantendo `críticas <= totais`.<br>• Comparativo **Atual vs. Simulado** (RPI, prioridade, perfil K-Means, regras e recomendações simuladas) e botão **`Voltar ao Dashboard`**, mantendo a simulação 100% isolada. |
| `/reports` | **Relatórios e Decisão** | • Documento operacional estruturado e pronto para **impressão / exportação em PDF**.<br>• **1. Fatores Determinantes da Pontuação**: até 3 critérios positivos de maior contribuição extraídos de `criteriaBreakdown`, diferenciando *Exposição / Postura Operacional* de *Impacto Estrutural do Ativo*, com explicações contextualizadas aos valores avaliados e análise clara da influência das regras sobre a prioridade (`initialPriority` vs. `priority`, diferenciando alterações de faixa de alertas como `R4`).<br>• Tabela expansível com os **8 critérios oficiais** (`Critério`, `Valor Observado`, `Valor Normalizado`, `Peso`, `Contribuição`).<br>• **2. Regras de Salvaguarda Acionadas**: detalhamento e papel de cada regra (`R1`–`R4`).<br>• **3. Plano de Ação e Mitigação**: recomendações derivadas exclusivamente do *snapshot* da avaliação oficial, com ação recomendada, prioridade, justificativa e objetivo esperado. |
| `/login` | **Login Corporativo** | • Seleção/autenticação com personas simuladas armazenadas localmente (`localStorage`) para controle de acesso às rotas protegidas (`authGuard`). |

---

## 4. Tecnologias e Organização

- **Angular 19.2** (*Standalone Components*, `CommonModule`, `FormsModule`, `HttpClient`)
- **TypeScript 5.7** e **RxJS 7.8**

```text
sad-seguranca/src/app/
├── core/
│   ├── guards/        # Proteção de rotas (authGuard)
│   ├── models/        # Contratos da API, ApplicationRisk, CriterionBreakdown e modelos analíticos
│   └── services/      # Integração REST, estado da carteira, K-Means/estatísticas, WSM e regras locais
├── features/
│   ├── dashboard/     # Lista, filtros, KPIs, perfis K-Means e modal de cadastro/edição
│   ├── simulation/    # Simulador What-If isolado
│   ├── reports/       # Relatório oficial de decisão, fatores determinantes e plano de ação
│   └── login/         # Tela de acesso com personas corporativas simuladas
└── shared/
    └── components/    # Navbar, Sidebar, badges de Prioridade/Cluster e modal do fluxograma
```

---

## 5. Como Executar Localmente

### Pré-requisitos
- **Node.js** (versão LTS compatível com Angular 19) e **npm**
- **Backend `sad-seguranca-backend` em execução** na porta `8080` (API configurada em `src/environments/environment.ts` como `http://localhost:8080/api`).

### Comandos

1. **Instalar as dependências**:
   ```bash
   npm install
   ```

2. **Iniciar o servidor de desenvolvimento** (`http://localhost:4200/`):
   ```bash
   npm start
   ```

3. **Gerar o build de produção** (saída em `dist/sad-seguranca/`):
   ```bash
   npm run build
   ```
