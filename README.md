# Aegis — Sistema de Apoio à Decisão para Priorização de Riscos de Segurança da Informação

> **Documentação complementar:**
> - Arquitetura, variáveis de ambiente, endpoints e seed do backend: [`sad-seguranca-backend/README.md`](sad-seguranca-backend/README.md)
> - Documentação técnica do modelo de decisão (normalização, WSM/RPI, `criteriaBreakdown`, `P1`–`P4`, regras `R1`–`R4` e *snapshot*): [`docs/MODELO-DE-DECISAO.md`](docs/MODELO-DE-DECISAO.md)

---

## 1. Apresentação

O **Aegis** é um Sistema de Apoio à Decisão (SAD) projetado para ajudar equipes e gestores de Segurança da Informação a **avaliar, priorizar e simular riscos em um portfólio de aplicações corporativas** de forma objetiva, auditável e transparente.

*(O projeto teve origem acadêmica sob o nome `SAD-Segurança`; por compatibilidade estrutural, os diretórios `sad-seguranca`, `sad-seguranca-backend`, os identificadores de pacotes Java e o banco PostgreSQL `sad_seguranca` mantêm a nomenclatura técnica original.)*

### Principais funcionalidades implementadas

- **Autenticação JWT e cadastro de usuários:** login seguro com token Bearer, validação de sessão ativa via `/api/auth/me` e tela de cadastro público (`/register`) com livre escolha de perfil para demonstração acadêmica.
- **Controle de acesso por perfil (RBAC):** aplicação de permissões diferenciadas no backend (Spring Security) e na interface (Angular) para os perfis `CISO`, `RISK_ANALYST`, `AUDITOR` e `SECURITY_OPERATOR`.
- **Inventário de aplicações (`/dashboard`):** consulta, busca por código/nome/categoria, filtro por prioridade (`P1`–`P4` e `Não avaliadas`), cadastro, edição e inativação lógica de aplicações com 8 indicadores de risco.
- **Avaliação oficial de risco (WSM + Regras `R1`–`R4`):** cálculo oficial no backend do **RPI (*Risk Priority Index*, escala 0 a 100)** por Soma Ponderada Multicritério (WSM), atribuição de prioridade inicial (`initialPriority`), aplicação de 4 regras determinísticas de salvaguarda (`R1` a `R4`) e persistência de *snapshot* histórico imutável.
- **Segmentação analítica por K-Means (`K = 3`):** agrupamento das aplicações da carteira em três perfis de risco (*Perfil Perimetral Crítico*, *Perfil Governança & LGPD* e *Perfil Operacional Estável*), com exibição opcional dos centróides.
- **Simulação *What-If* isolada (`/simulation`):** ajuste interativo de indicadores e cenários rápidos (*Remediar Vulns Críticas*, *Blindar Perímetro (VPN)*, *Auditoria Concluída*) em memória, sem alterar os dados oficiais do inventário.
- **Relatórios e Decisão (`/reports`):** dossiê estruturado pronto para impressão/PDF com fatores determinantes da pontuação, tabela detalhada dos 8 critérios e pesos, regras acionadas e plano de ação e mitigação.
- **Gerenciamento administrativo de usuários (`/users`):** exclusivo do `CISO`, permitindo listar, filtrar, cadastrar, editar nome/perfil (com e-mail bloqueado) e ativar/inativar contas logicamente com proteção contra auto-inativação e remoção do último `CISO` ativo.

---

## 2. Tecnologias Utilizadas

### Frontend (`sad-seguranca/`)
- **Angular 19.2** (*Standalone Components*, Reactive Forms, HttpClient, Router, Guards e HTTP Interceptor)
- **TypeScript 5.7** e **RxJS 7.8**
- **SCSS** (tema escuro com detalhes visuais em dourado e microanimações CSS)
- **Karma + Jasmine** (testes unitários)

### Backend (`sad-seguranca-backend/`)
- **Java 21 (LTS)** e **Spring Boot 3.3.5**
- **Spring Web**, **Spring Data JPA (Hibernate)** com validação estrita de schema (`ddl-auto: validate`) e **Bean Validation** (`jakarta.validation`)
- **Spring Security** com autenticação stateless **JWT** (`jjwt` `0.12.6`, assinatura HMAC-SHA256) e hash de senhas com **BCrypt**
- **Flyway** (`flyway-core` e `flyway-database-postgresql`) com migrações versionadas `V1` a `V13`
- **Apache Maven** e **JUnit 5 / Mockito / MockMvc** (testes unitários e de integração)

### Banco de Dados
- **PostgreSQL** (armazenamento relacional com UUIDs e JSONB)

---

## 3. Pré-requisitos

Certifique-se de ter as seguintes ferramentas instaladas e disponíveis no `PATH` do sistema operacional antes de iniciar:

| Ferramenta | Requisito identificado no projeto | Comando para verificar |
| :--- | :--- | :--- |
| **Git** | Para clonar o repositório | `git --version` |
| **Java JDK** | **Java 21** (configurado em `pom.xml`) | `java -version` |
| **Apache Maven** | **Maven 3.9+** (o repositório não inclui `mvnw`) | `mvn -version` |
| **PostgreSQL** | Em execução na porta padrão `5432` | `psql --version` |
| **Node.js e npm** | Node.js LTS compatível com **Angular 19** (ex.: 20 LTS ou 22 LTS) | `node -v` e `npm -v` |

> **Atenção:** Como o projeto backend não utiliza Maven Wrapper (`mvnw` / `mvnw.cmd`), é obrigatório utilizar o comando `mvn` instalado na máquina.

---

## 4. Obtenção do Projeto

Clone o repositório oficial e acesse a pasta raiz:

```bash
git clone https://github.com/AndSCarval/SAD-Seguranca.git
cd SAD-Seguranca
```

Estrutura principal do repositório:

```text
SAD-Seguranca/
├── README.md                  # Este guia completo de instalação e avaliação
├── sad-seguranca-backend/     # API REST Java 21 / Spring Boot 3.3.5 (porta 8080)
│   ├── README.md              # Documentação técnica complementar do backend
│   ├── pom.xml
│   └── src/
└── sad-seguranca/             # Aplicação Web Angular 19 (porta 4200)
    ├── package.json
    ├── public/
    └── src/
```

---

## 5. Configuração do Banco de Dados

### 5.1. Criar o banco PostgreSQL

Com o serviço do PostgreSQL em execução na porta `5432`, crie o banco de dados `sad_seguranca` via terminal (`psql`) ou pelo pgAdmin:

```bash
psql -U postgres -h localhost -c "CREATE DATABASE sad_seguranca;"
```

> Não é necessário criar tabelas manualmente: o **Flyway** criará toda a estrutura e carregará os parâmetros iniciais da metodologia assim que o backend iniciar.

### 5.2. Configurar as variáveis de ambiente do backend

Por segurança, o arquivo `sad-seguranca-backend/src/main/resources/application.yml` não armazena senha do banco nem chave secreta JWT fixa. Antes de iniciar o backend, defina as variáveis abaixo **no mesmo terminal** em que executará o Maven:

| Variável | Obrigatória? | Valor padrão (se omitida) | Finalidade |
| :--- | :---: | :--- | :--- |
| `DB_URL` | Não | `jdbc:postgresql://localhost:5432/sad_seguranca` | URL JDBC de conexão com o PostgreSQL |
| `DB_USERNAME` | **Sim** | *Nenhum* | Usuário de acesso ao PostgreSQL (ex.: `postgres`) |
| `DB_PASSWORD` | **Sim** | *Nenhum* | Senha do usuário PostgreSQL configurado na máquina |
| `JWT_SECRET` | **Sim** | *Nenhum* | Chave secreta usada na assinatura HMAC-SHA256 dos tokens JWT (**mínimo de 32 caracteres/bytes em UTF-8**) |
| `JWT_EXPIRATION_MS` | Não | `28800000` (8 horas) | Tempo de validade do token JWT em milissegundos |

#### Exemplo no Windows (PowerShell)

Substitua os valores entre `<...>` pelos dados reais da sua máquina local:

```powershell
$env:DB_URL="jdbc:postgresql://localhost:5432/sad_seguranca"
$env:DB_USERNAME="<seu_usuario_postgres>"
$env:DB_PASSWORD="<sua_senha_postgres>"
$env:JWT_SECRET="<defina-uma-chave-secreta-local-com-pelo-menos-32-caracteres>"
$env:JWT_EXPIRATION_MS="28800000"
```

#### Exemplo no Linux / macOS (Bash/Zsh)

```bash
export DB_URL="jdbc:postgresql://localhost:5432/sad_seguranca"
export DB_USERNAME="<seu_usuario_postgres>"
export DB_PASSWORD="<sua_senha_postgres>"
export JWT_SECRET="<defina-uma-chave-secreta-local-com-pelo-menos-32-caracteres>"
export JWT_EXPIRATION_MS="28800000"
```

> **Importante:** Se `DB_USERNAME`, `DB_PASSWORD` ou `JWT_SECRET` não estiverem definidas no terminal atual, ou se `JWT_SECRET` tiver menos de 32 caracteres/bytes, a inicialização do Spring Boot será interrompida imediatamente.

---

## 6. Inicialização do Backend

No mesmo terminal em que as variáveis de ambiente foram exportadas, acesse a pasta `sad-seguranca-backend` e inicie a API:

```bash
cd sad-seguranca-backend
mvn spring-boot:run
```

- **Perfil de execução:** a execução padrão (sem `-Dspring-boot.run.profiles`) é suficiente e recomendada para avaliar o sistema criando contas diretamente pela tela de cadastro (`/register`).
  - *(Opcional)* Caso deseje pré-cadastrar usuários iniciais automaticamente via variáveis `SEED_*`, há suporte aos perfis `local` ou `dev` detalhados em [`sad-seguranca-backend/README.md`](sad-seguranca-backend/README.md#seed-de-usuários-iniciais-perfis-local-e-dev).
- **Migrações Flyway:** na primeira inicialização, o Flyway executa automaticamente os scripts `V1` a `V13` de `src/main/resources/db/migration`, criando as tabelas (`users`, `applications`, `methodology_versions`, `risk_weights`, `risk_rules`, `clusters`, `risk_assessments`, `assessment_indicators`, `assessment_rules`, `simulations`, `simulation_indicators`) e inserindo a metodologia `1.0.0`, os 8 pesos e as regras `R1`–`R4`.
- **Porta e validação:** o backend sobe na porta **`8080`**. Após aparecer a mensagem de inicialização concluída no console (`Started SadSegurancaApplication`), você pode confirmar a saúde do serviço abrindo no navegador ou via `curl`:

```bash
curl http://localhost:8080/api/health
```

Resposta esperada (HTTP `200 OK`):

```json
{
  "status": "UP",
  "service": "sad-seguranca-backend",
  "timestamp": "...",
  "stage": "ETAPA_01_INITIAL_STRUCTURE"
}
```

---

## 7. Inicialização do Frontend

Deixe o terminal do backend em execução e abra um **segundo terminal** na raiz do repositório (`SAD-Seguranca`).

1. Acesse a pasta do frontend e instale as dependências:

   ```bash
   cd sad-seguranca
   npm install
   ```

2. Inicie o servidor de desenvolvimento Angular:

   ```bash
   npm start
   ```

3. Aguarde a compilação concluir e acesse a aplicação no navegador:

   **`http://localhost:4200`**

> **Observação:** Em `sad-seguranca/src/environments/environment.ts`, o frontend está configurado para consumir a API em `http://localhost:8080/api`, e o CORS do backend aceita requisições originadas de `http://localhost:4200`.

---

## 8. Primeiro Acesso

1. Ao abrir `http://localhost:4200`, como não há sessão autenticada, o sistema redireciona automaticamente para **`/login`**.
2. Clique em **"Cadastre-se"** (rota **`/register`**).
3. Preencha os campos do formulário:
   - **Nome Completo**
   - **E-mail Corporativo**
   - **Senha** e **Confirmar Senha** (mínimo de 8 e máximo de 128 caracteres)
   - **Perfil de Acesso**
   > Para facilitar a demonstração acadêmica, o cadastro público permite selecionar livremente qualquer um dos 4 perfis disponíveis. Recomenda-se criar a **primeira conta com o perfil `CISO` (Diretor de Segurança da Informação)** para ter acesso completo a todas as telas, incluindo o módulo de gerenciamento de usuários.
4. Após confirmar o cadastro, você será redirecionado para `/login`. Informe o e-mail e a senha recém-cadastrados e clique em **"Acessar Plataforma"**.

---

## 9. Perfis de Acesso

O Aegis implementa autorização RBAC consistente no backend e na interface para quatro perfis:

| Funcionalidade | `CISO`<br>*(Diretor de Segurança da Informação)* | `RISK_ANALYST`<br>*(Analista de Riscos)* | `AUDITOR`<br>*(Auditor)* | `SECURITY_OPERATOR`<br>*(Operador de Segurança)* |
| :--- | :---: | :---: | :---: | :---: |
| **Dashboard Principal (`/dashboard`)** | Completo | Completo | Consulta | Operacional |
| **Visualizar aplicações** | Sim | Sim | Sim | Sim |
| **Cadastrar e editar aplicações** | Sim | Sim | Não | Sim |
| **Inativar aplicações (exclusão lógica)** | Sim | Não | Não | Não |
| **Executar avaliação oficial de risco** | Sim | Sim | Não | Não |
| **Módulo de Simulação What-If (`/simulation`)** | Sim | Sim | Não | Não |
| **Relatórios e Decisão (`/reports`)** | Completo | Completo | Completo | Limitado *(sem tabela de pesos detalhada e sem histórico completo)* |
| **Gerenciar Usuários (`/users`)** | Sim | Não | Não | Não |

> **Nota:** Tentativas de acessar rotas restritas diretamente pela URL (como `/users` ou `/simulation` sem permissão) redirecionam automaticamente para `/dashboard?accessDenied=true` com aviso visual; chamadas diretas não autorizadas na API retornam HTTP `403 Forbidden`.

---

## 10. Roteiro de Testes para Avaliação

A sequência abaixo permite validar todas as capacidades da plataforma de ponta a ponta:

### Etapa 1 — Cadastro inicial e autenticação (`CISO`)
1. Em `/register`, crie uma conta selecionando o perfil **Diretor de Segurança da Informação (`CISO`)**.
2. Faça login em `/login` e verifique o redirecionamento para `/dashboard`, exibindo o nome e perfil na barra superior e os 4 itens na barra lateral (*Dashboard Principal*, *Módulo de Simulação*, *Relatórios e Decisão* e *Gerenciar Usuários*).

### Etapa 2 — Cadastro e consistência de aplicações (`CISO`, `RISK_ANALYST` ou `SECURITY_OPERATOR`)
1. No `/dashboard`, clique em **"+ Nova Aplicação"**.
2. Cadastre uma aplicação de teste e valide duas opções:
   - **"Salvar Aplicação"**: cria a aplicação sem avaliação inicial (ela aparece filtrável em **`Não avaliadas`**).
   - **"Salvar e Avaliar Risco"**: salva e executa a avaliação oficial imediatamente.
3. Experimente informar `Vulnerabilidades Críticas > Vulnerabilidades Totais` no formulário para observar a proteção automática de consistência (`críticas <= totais`).
4. Cadastre ao menos 2 ou 3 aplicações com perfis distintos (ex.: uma exposta à Internet com dados `RESTRITO_LGPD` e vulnerabilidades críticas `>= 1`, e outra interna com dados `PUBLICO` e `<= 100` usuários) para visualizar a distribuição nos KPIs e nos 3 clusters **K-Means**.

### Etapa 3 — Avaliação oficial de riscos e regras `R1`–`R4` (`CISO` ou `RISK_ANALYST`)
1. Na tabela do `/dashboard`, clique em **"Avaliar"** (ou **"Reavaliar"**) em uma aplicação não avaliada ou recém-editada.
2. Teste um cenário que dispare a regra **R1 (Hard Stop LGPD)**: aplicação com `internetExposed = true`, `dataSensitivity = RESTRITO_LGPD` e `criticalVulnerabilities >= 1` deve resultar em prioridade final **`P1`**.
3. Clique em **"Ver detalhes dos centróides"** na seção *Perfis de Risco Identificados (K-Means)* para inspecionar os centróides calculados em tempo real.

### Etapa 4 — Simulação *What-If* (`CISO` ou `RISK_ANALYST`)
1. Acesse **"Módulo de Simulação"** na barra lateral (ou clique em **"Simular"** na linha de uma aplicação no Dashboard).
2. Altere os controles deslizantes de vulnerabilidades, criticidade, sensibilidade ou exposição à Internet, ou utilize os botões de cenários rápidos (**"Remediar Vulns Críticas"**, **"Blindar Perímetro (VPN)"**, **"Auditoria Concluída"**).
3. Observe a comparação lado a lado entre o estado oficial (*Atual*) e o cenário simulado (*Simulado*).
4. Volte ao `/dashboard` e confirme que a pontuação e os dados oficiais da aplicação permaneceram intactos (a simulação é 100% isolada em memória).

### Etapa 5 — Relatórios e Decisão (`CISO`, `RISK_ANALYST`, `AUDITOR` e visão limitada do `SECURITY_OPERATOR`)
1. Acesse **"Relatórios e Decisão"** (`/reports`) ou clique em **"Detalhes"** em uma aplicação já avaliada.
2. Selecione uma aplicação avaliada e verifique:
   - Resumo da decisão (`P1`–`P4` e Score RPI oficial);
   - **Fatores Determinantes da Pontuação** e o botão **"Exibir tabela de critérios e pesos"** (mostrando `Valor Observado`, `Valor Normalizado`, `Peso` e `Contribuição`);
   - **Regras de Salvaguarda Acionadas** (`R1`–`R4`);
   - **Plano de Ação e Mitigação**;
   - **Histórico de Avaliações** e opção de impressão/exportação em PDF.

### Etapa 6 — Gerenciamento de Usuários e salvaguardas (`CISO`)
1. Acesse **"Gerenciar Usuários"** (`/users`) pela barra lateral.
2. Clique em **"+ Novo Usuário"** e crie contas com os perfis **`RISK_ANALYST`**, **`AUDITOR`** e **`SECURITY_OPERATOR`** (para usá-las na próxima etapa).
3. Teste a edição de um usuário criado (**"Editar"**): confirme que o campo **e-mail fica desabilitado** e apenas **nome** e **perfil** podem ser alterados.
4. Teste a tentativa de editar o próprio usuário `CISO` logado: confirme que a alteração do próprio perfil para outro papel fica bloqueada (e o botão **"Inativar"** permanece desabilitado para a própria conta e para o último `CISO` ativo).
5. Teste inativar e reativar um usuário secundário e observe a janela de confirmação obrigatória antes da operação.

### Etapa 7 — Validação das restrições RBAC e inativação de aplicação
1. Encerre a sessão atual (ícone de sair na barra superior) e entre sucessivamente com as contas criadas:
   - **`AUDITOR`**: deve visualizar Dashboard, Relatórios completos e histórico, mas **não** deve ver botões de criar/editar/inativar aplicações, botão de avaliar risco, item *Módulo de Simulação* nem *Gerenciar Usuários*.
   - **`SECURITY_OPERATOR`**: pode cadastrar e editar aplicações no Dashboard, mas **não** vê avaliação, inativação, simulação ou usuários; ao abrir `/reports`, deve visualizar o banner informativo de acesso limitado e apenas o resumo da última avaliação (sem tabela detalhada de pesos e sem histórico completo).
   - **`RISK_ANALYST`**: possui acesso operacional completo às avaliações, simulações e relatórios, mas **não** vê o botão **"Inativar"** nas aplicações nem o item **"Gerenciar Usuários"**.
2. Tente acessar manualmente `http://localhost:4200/users` ou `http://localhost:4200/simulation` com o perfil `AUDITOR` e verifique o bloqueio com redirecionamento para o Dashboard.
3. Volte a entrar como **`CISO`**, teste a inativação lógica de uma aplicação de teste no Dashboard (**"Inativar"**) e tente entrar com um usuário marcado como **Inativo** em `/users` para confirmar a mensagem de bloqueio HTTP `403` no login.

---

## 11. Solução de Problemas Comuns

| Sintoma / Erro | Causa provável | Como resolver |
| :--- | :--- | :--- |
| **`Could not resolve placeholder 'DB_USERNAME' / 'DB_PASSWORD' / 'JWT_SECRET'`** | Variáveis de ambiente não foram definidas no terminal onde o backend foi iniciado | Defina todas as variáveis obrigatórias na sessão atual do terminal antes de rodar `mvn spring-boot:run`. |
| **`A chave JWT deve possuir pelo menos 32 bytes para HMAC-SHA256`** | `JWT_SECRET` informada tem menos de 32 caracteres/bytes | Utilize uma string com pelo menos 32 caracteres. |
| **`Connection to localhost:5432 refused`** ou erro ao conectar ao PostgreSQL | Serviço do PostgreSQL está parado ou escutando em outra porta | Inicie o serviço do PostgreSQL na porta `5432` (ou ajuste `DB_URL`) e tente novamente. |
| **`FATAL: database "sad_seguranca" does not exist`** | Banco de dados ainda não foi criado no PostgreSQL | Execute `psql -U postgres -h localhost -c "CREATE DATABASE sad_seguranca;"` antes de iniciar o backend. |
| **`Web server failed to start. Port 8080 was already in use`** ou porta `4200` ocupada | Outro processo já está usando a porta `8080` (backend) ou `4200` (frontend) | Encerre o processo que ocupa a porta (`8080` ou `4200`). Nota: a configuração padrão do CORS e do frontend espera especificamente `8080` e `4200`. |
| **`'mvn' is not recognized` / erro de versão do Java** | Maven não está no `PATH` ou o `JAVA_HOME` aponta para versão inferior ao Java 21 | Instale Maven 3.9+ e JDK 21, configure `JAVA_HOME` e adicione `mvn` e `java` ao `PATH`. |
| **Erro no `npm install` ou `ng serve`** | Versão incompatível do Node.js ou cache corrompido | Utilize Node.js LTS compatível com Angular 19 (20 LTS ou 22 LTS), remova `node_modules` se necessário e rode `npm install` novamente. |
| **Frontend exibe erro de conexão ao tentar logar ou cadastrar** | Backend não está rodando em `http://localhost:8080` ou frontend foi aberto em origem diferente de `http://localhost:4200` (bloqueio CORS) | Confirme que o backend responde em `http://localhost:8080/api/health` e acesse o frontend estritamente por `http://localhost:4200`. |
| **Redirecionamento para `/login?reason=session_expired`** | Token JWT expirou (`JWT_EXPIRATION_MS`), foi invalidado após reinício com outra `JWT_SECRET` ou usuário ficou indisponível | Faça login novamente para emitir um novo token válido. |
| **Erro HTTP `403` no login** | A conta utilizada foi inativada (`active = false`) por um `CISO` | Reative a conta com um usuário `CISO` em `/users` ou utilize outra conta ativa. |

---

## 12. Encerramento

Para finalizar a execução da plataforma com segurança:

1. No terminal do **frontend** (`npm start`), pressione **`Ctrl + C`** (e confirme com `S` / `Y` se solicitado pelo Windows).
2. No terminal do **backend** (`mvn spring-boot:run`), pressione **`Ctrl + C`** para encerrar o servidor Spring Boot.
3. Os dados criados permanecem persistidos no banco `sad_seguranca` do PostgreSQL. Caso deseje encerrar também o serviço do PostgreSQL, utilize o gerenciador de serviços do sistema operacional (ou mantenha-o ativo normalmente).
