# Aegis — Modelo de Decisão

Especificação técnica do modelo híbrido de apoio à decisão utilizado pelo **Aegis** (*Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação*), implementado no backend para o cálculo oficial e auditável do **RPI (*Risk Priority Index*)**, aplicação do motor de regras determinísticas de salvaguarda (**R1 a R4**), controle de versões de metodologia e preservação do histórico imutável de avaliações com *snapshot* integral dos indicadores avaliados.

> Para instruções de instalação, configuração, execução e catálogo de endpoints da plataforma, consulte o [`README.md` principal](../README.md) e a [documentação técnica do backend](../sad-seguranca-backend/README.md).

---

## 1. Visão Geral e Propósito Decisório

Organizações frequentemente mantêm dezenas ou centenas de aplicações com diferentes níveis de exposição, criticidade para o negócio, sensibilidade de dados e passivos de vulnerabilidades. Decisões puramente intuitivas tendem a priorizar apenas o volume bruto de falhas ou a urgência percebida de momento, gerando desperdício de esforço operacional.

Para resolver esse problema, o **Aegis** adota um **modelo de decisão híbrido**, combinando:

1. **Avaliação Quantitativa Multicritério — WSM (*Weighted Sum Model*)**: sintetiza oito indicadores heterogêneos em um índice único contínuo (**RPI**, de `0,0` a `100,0`), permitindo ranquear e comparar aplicações objetivamente.
2. **Motor de Regras Determinísticas de Salvaguarda (`R1` a `R4`)**: atua como camada de governança sobre o resultado quantitativo, impedindo que a compensação linear do WSM mascare situações críticas inaceitáveis (como dados regulados pela LGPD expostos na Internet com falhas críticas) ou desperdice recursos em ativos internos de baixo impacto.
3. **Rastreabilidade por *Snapshot* e Versão Metodológica**: cada avaliação registra em tabela própria (`assessment_indicators`) o retrato exato dos oito indicadores no momento da avaliação, vinculado à versão da metodologia (`methodology_versions`) utilizada, garantindo que alterações cadastrais posteriores não distorçam avaliações históricas já emitidas.

---

## 2. Normalização dos 8 Indicadores e Justificativas

### 2.1. Por que normalizar os indicadores?

Os oito indicadores de entrada possuem naturezas e escalas completamente distintas (contagens absolutas de vulnerabilidades, categorias qualitativas como `VITAL`, valores booleanos e volume de usuários na casa de dezenas de milhares). Somá-los diretamente produziria distorção severa em favor das variáveis de maior magnitude numérica (como quantidade de usuários).

Por isso, antes da ponderação, cada critério é convertido para uma escala adimensional comum no intervalo **`[0,0 , 1,0]`**, onde `0,0` representa ausência de contribuição ao risco naquele critério e `1,0` representa o patamar máximo ou teto de saturação definido pela metodologia.

### 2.2. Regra de Normalização e Justificativa por Critério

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

## 3. Modelo de Soma Ponderada (WSM), Cálculo do RPI e Pesos

Após a normalização, o **RPI (*Risk Priority Index*)** é obtido pelo **Modelo de Soma Ponderada (*Weighted Sum Model* — WSM)**, multiplicado por `100`, limitado ao intervalo `[0,0 , 100,0]` e arredondado para **1 casa decimal** (`HALF_UP`):

```text
RPI = arredondamento_1( lim_[0,100]( ( Σ (Iᵢ × wᵢ) ) × 100 ) )
```

onde `Iᵢ` é o valor normalizado do critério `i` e `wᵢ` é o peso oficial vinculado à versão da metodologia (`Σ wᵢ = 1,0000`).

### 3.1. Distribuição de Pesos na Metodologia Inicial (`1.0.0`)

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

### 3.2. Decomposição Oficial por Critério (`criteriaBreakdown`)

Para permitir auditabilidade e transparência sem que o frontend precise recalcular fórmulas, cada avaliação retorna a lista `criteriaBreakdown` com os oito critérios calculados sobre o *snapshot* (`assessment_indicators`) e os pesos da metodologia vinculada à própria avaliação:

- `indicatorCode`: identificador do critério;
- `observedValue`: valor bruto capturado no momento da avaliação;
- `normalizedValue`: valor normalizado `Iᵢ` na escala `[0, 1]`;
- `weight`: peso `wᵢ` da versão metodológica utilizada;
- `contributionPoints`: contribuição individual `(Iᵢ × wᵢ × 100)`, mantida com **4 casas decimais** de precisão para que a soma das oito contribuições reproduza fielmente o RPI oficial quando arredondada para 1 casa decimal.

---

## 4. Faixas Quantitativas de Prioridade (`initialPriority`)

A partir do RPI calculado, o sistema atribui a prioridade quantitativa inicial:

| Prioridade | Faixa de RPI | Significado Operacional |
| :---: | :---: | :--- |
| **P1** | `RPI >= 75,0` | Risco crítico — resposta e remediação imediatas. |
| **P2** | `55,0 <= RPI < 75,0` | Risco alto — tratamento prioritário no ciclo atual. |
| **P3** | `35,0 <= RPI < 55,0` | Risco médio — planejamento em backlog técnico. |
| **P4** | `RPI < 35,0` | Risco baixo — monitoramento contínuo padrão. |

---

## 5. Motor de Regras Determinísticas de Salvaguarda (`R1` a `R4`)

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

## 6. Consistência Cadastral e Rastreabilidade por *Snapshot*

### 6.1. Consistência Cadastral de Vulnerabilidades

No cadastro e na edição de aplicações (`ApplicationService`), o backend valida que **`criticalVulnerabilities <= totalVulnerabilities`**, rejeitando payloads inconsistentes com HTTP `400 Bad Request` (`BusinessException`), garantindo coerência semântica dos indicadores antes de qualquer avaliação.

### 6.2. Persistência do *Snapshot* e Versionamento Metodológico

Para assegurar auditabilidade ao longo do tempo, o modelo de decisão é sustentado por estruturas dedicadas de versionamento e retrato histórico:

| Estrutura / Tabela | Papel na Rastreabilidade do Modelo |
| :--- | :--- |
| `methodology_versions` | Versiona as metodologias de cálculo (iniciada com a versão `1.0.0` carregada pela migration `V12`). |
| `risk_weights` | Armazena os pesos dos oito critérios vinculados a cada versão metodológica (soma igual a `1,0000`). |
| `risk_rules` | Catálogo das regras determinísticas vinculadas à metodologia. |
| `risk_assessments` | Registro histórico imutável das avaliações executadas, preservando `initial_priority`, prioridade final e `technical_debt_alert` (`V13`). |
| `assessment_indicators` | *Snapshot* 1:1 dos oito indicadores observados no instante da avaliação, impedindo que edições futuras na aplicação alterem avaliações passadas. |
| `assessment_rules` | Registra quais regras (`R1`–`R4`) foram efetivamente disparadas em cada avaliação. |
