import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-methodology',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="methodology-page">
      <div class="page-header">
        <div class="breadcrumbs">SAD-Segurança / Documentação Científica</div>
        <h1>Metodologia, Fluxograma & Arquitetura do SAD</h1>
        <p class="header-desc">
          Fundamentação formal do modelo híbrido de apoio à decisão, fluxograma do sistema e roteiro de evolução técnica (Spring Boot + PostgreSQL).
        </p>
      </div>

      <!-- 1. FLUXOGRAMA DE FUNCIONAMENTO (ETAPAS 1 A 5) -->
      <section class="doc-card">
        <div class="card-header">
          <span class="badge-tech">Fluxograma Conceitual</span>
          <h2>1. Fluxo Metodológico do Sistema de Apoio à Decisão</h2>
        </div>

        <div class="flowchart-container">
          <!-- Passo 1 -->
          <div class="flow-box phase-1">
            <div class="box-tag">ETAPA 01</div>
            <h3>Entrada de Dados</h3>
            <p>Ingestão de métricas e inventário de ativos</p>
            <ul>
              <li>• Inventário de Ativos (APIs, Web, ERP)</li>
              <li>• Scanners SAST/DAST (Vulns Críticas e Totais)</li>
              <li>• Metadados de Negócio (Criticidade, LGPD)</li>
              <li>• Histórico de Incidentes e Dias sem Auditoria</li>
            </ul>
          </div>

          <div class="flow-arrow">➔</div>

          <!-- Passo 2 -->
          <div class="flow-box phase-2">
            <div class="box-tag">ETAPA 02</div>
            <h3>Preparação & Normalização</h3>
            <p>Sanitização e vetorização multivariada</p>
            <ul>
              <li>• Higienização de campos inconsistentes</li>
              <li>• Normalização para escala $[0, 1]$</li>
              <li>• Construção de vetores 4D para agrupamento</li>
              <li>• Identificação de drifts de auditoria</li>
            </ul>
          </div>

          <div class="flow-arrow">➔</div>

          <!-- Passo 3 -->
          <div class="flow-box phase-3">
            <div class="box-tag">ETAPA 03</div>
            <h3>Funções Analíticas</h3>
            <p>Sumarização, Clusterização e Classificação</p>
            <ul>
              <li>• <strong>Sumarização:</strong> $\mu$, mediana, $\sigma$, quartis</li>
              <li>• <strong>K-Means (K=3):</strong> Perfis Perimetral, LGPD, Estável</li>
              <li>• <strong>Score RPI:</strong> Soma Ponderada (0 a 100 pts)</li>
            </ul>
          </div>

          <div class="flow-arrow">➔</div>

          <!-- Passo 4 -->
          <div class="flow-box phase-4">
            <div class="box-tag">ETAPA 04</div>
            <h3>Motor Decisório Híbrido</h3>
            <p>Síntese com Regras Explícitas (Guardrails)</p>
            <ul>
              <li>• <strong>R1 Hard Stop:</strong> Internet + LGPD + Vuln = P1</li>
              <li>• <strong>R2 Drift:</strong> Vital + >180d = Elevação preventiva</li>
              <li>• <strong>R3 Teto P4:</strong> Baixo impacto = Conservação de verba</li>
              <li>• Enquadramento final: P1, P2, P3 ou P4</li>
            </ul>
          </div>

          <div class="flow-arrow">➔</div>

          <!-- Passo 5 -->
          <div class="flow-box phase-5">
            <div class="box-tag">ETAPA 05</div>
            <h3>Apoio à Decisão & Prescrição</h3>
            <p>Interfaces operacionais para o Gestor (CISO)</p>
            <ul>
              <li>• <strong>Dashboard:</strong> KPIs, clusters e ranking</li>
              <li>• <strong>Simulador What-If:</strong> Recálculo dinâmico</li>
              <li>• <strong>Relatórios:</strong> Dossiê transparente e ações</li>
            </ul>
          </div>
        </div>
      </section>

      <!-- 2. DECLARAÇÃO DE INTEGRIDADE & MODELOS ANALÍTICOS -->
      <section class="doc-card">
        <div class="card-header">
          <span class="badge-tech">Integridade Acadêmica</span>
          <h2>2. Transparência Científica: O que é Local vs. Arquitetura Futura</h2>
        </div>

        <p class="doc-text">
          Em conformidade com as boas práticas de integridade científica, <strong>o SAD-Segurança não simula métricas artificiais de Machine Learning (como acurácia empírica ou F1-score)</strong>, pois classificadores supervisionados demandam bases históricas reais rotuladas com centenas de incidentes confirmados. 
          Em vez disso, utiliza um modelo <strong>multicritério determinístico explicável (WSM + K-Means + Regras)</strong> altamente adequado para suporte à decisão gerencial.
        </p>

        <div class="matrix-table-wrap">
          <table class="doc-table">
            <thead>
              <tr>
                <th>Componente Decisório</th>
                <th>Executado Efetivamente no Protótipo Angular</th>
                <th>Planejado para Produção no Backend (Spring Boot + Python)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Sumarização Estatística</strong></td>
                <td>Computada dinamicamente via <code>AnalyticsEngineService</code> (média, mediana, desvio padrão, min/max).</td>
                <td>Consultas agregadas e índices em PostgreSQL (ex.: agregações analíticas de alta performance).</td>
              </tr>
              <tr>
                <td><strong>Agrupamento K-Means</strong></td>
                <td>Algoritmo K-Means real com convergência iterativa de centróides sobre vetores normalizados em TypeScript.</td>
                <td>Pipeline de Machine Learning em Python (Scikit-Learn/MLflow) orquestrado via mensageria assíncrona.</td>
              </tr>
              <tr>
                <td><strong>Classificação RPI (WSM)</strong></td>
                <td>Fórmula determinística de Soma Ponderada normalizada com pesos configuráveis ($w_i$).</td>
                <td>Microserviço de cálculo de risco em Java 17+ / Spring Boot.</td>
              </tr>
              <tr>
                <td><strong>Regras de Salvaguarda</strong></td>
                <td>Motor determinístico de inferência com rastreabilidade da decisão e explicabilidade imediata.</td>
                <td>Motor corporativo de <em>Policy as Code</em> (OPA - Open Policy Agent) ou Drools.</td>
              </tr>
              <tr>
                <td><strong>Autenticação & Sessão</strong></td>
                <td>Sessão simulada com 3 perfis corporativos e persistência em <code>localStorage</code>.</td>
                <td>Spring Security com suporte a JWT, OAuth2 e autenticação corporativa via Active Directory / LDAP.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 3. MATRIZ DE CRITÉRIOS E PESOS MATEMÁTICOS -->
      <section class="doc-card">
        <div class="card-header">
          <span class="badge-tech">Formulações Matemáticas</span>
          <h2>3. Modelo Matemático da Pontuação de Prioridade (RPI)</h2>
        </div>

        <p class="doc-text">
          O Índice de Prioridade de Risco ($RPI$) para cada aplicação varia de 0 a 100 pontos, formulado como:
        </p>

        <div class="math-box">
          {{ formulaText }}
        </div>

        <div class="thresholds-grid">
          <div class="thresh-item t-p1">
            <strong>P1 - Prioridade Crítica</strong>
            <span>RPI &ge; 75 ou Disparo de Regra R1 (Hard Stop)</span>
            <small>Ação de remediação imediata em até 48 horas.</small>
          </div>
          <div class="thresh-item t-p2">
            <strong>P2 - Prioridade Alta</strong>
            <span>55 &le; RPI &lt; 75 ou Disparo de Regra R2 (Drift)</span>
            <small>Tratamento no ciclo corrente de sprint de segurança.</small>
          </div>
          <div class="thresh-item t-p3">
            <strong>P3 - Prioridade Média</strong>
            <span>35 &le; RPI &lt; 55</span>
            <small>Planejamento em backlog de manutenção de vulnerabilidades.</small>
          </div>
          <div class="thresh-item t-p4">
            <strong>P4 - Prioridade Baixa</strong>
            <span>RPI &lt; 35 ou Disparo de Regra R3 (Teto Isolado)</span>
            <small>Monitoramento contínuo e aceitação formal de risco residual.</small>
          </div>
        </div>
      </section>

      <!-- 4. REGISTRO DE PENDÊNCIAS PARA ETAPAS POSTERIORES -->
      <section class="doc-card">
        <div class="card-header">
          <span class="badge-tech">Roadmap de Engenharia</span>
          <h2>4. Registro de Pendências de Implementação e Verificação Futura</h2>
        </div>

        <p class="doc-text">
          Conforme diretriz de escopo, registram-se formalmente as atividades reservadas para a etapa de backend e testes integrados:
        </p>

        <div class="roadmap-grid">
          <div class="roadmap-card">
            <span class="step-lbl">BACKEND API REST</span>
            <h4>Java 17+ & Spring Boot 3</h4>
            <p>Construção dos controladores REST (<code>/api/v1/applications</code>, <code>/api/v1/simulation</code>, <code>/api/v1/auth</code>) com validações Bean Validation (JSR 380).</p>
          </div>

          <div class="roadmap-card">
            <span class="step-lbl">PERSISTÊNCIA RELACIONAL</span>
            <h4>PostgreSQL & Flyway</h4>
            <p>Modelagem relacional de tabelas de inventário, vulnerabilidades e snapshots históricos de pontuação com migrações versionadas.</p>
          </div>

          <div class="roadmap-card">
            <span class="step-lbl">INTEGRAÇÃO COM SCANNERS</span>
            <h4>Conectores de Varredura</h4>
            <p>Ingestão automatizada de arquivos SARIF e relatórios JSON de ferramentas como OWASP ZAP, SonarQube, Trivy e Snyk.</p>
          </div>

          <div class="roadmap-card">
            <span class="step-lbl">TESTES AUTOMATIZADOS</span>
            <h4>Cobertura de Testes</h4>
            <p>Testes de integração com Testcontainers (PostgreSQL mock), testes unitários JUnit 5 no Spring Boot e Cypress/Playwright no frontend.</p>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .methodology-page {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .page-header {
      .breadcrumbs {
        font-size: 0.75rem;
        color: #6366f1;
        font-weight: 700;
        text-transform: uppercase;
        margin-bottom: 4px;
      }

      h1 {
        margin: 0;
        font-size: 1.65rem;
        color: #f8fafc;
        font-weight: 800;
        letter-spacing: -0.02em;
      }

      .header-desc {
        margin: 4px 0 0;
        color: #94a3b8;
        font-size: 0.875rem;
        max-width: 800px;
      }
    }

    .doc-card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 14px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;

      .card-header {
        display: flex;
        flex-direction: column;
        gap: 6px;

        .badge-tech {
          display: inline-block;
          font-size: 0.7rem;
          font-weight: 800;
          color: #818cf8;
          text-transform: uppercase;
          background: rgba(99, 102, 241, 0.15);
          border: 1px solid rgba(99, 102, 241, 0.3);
          padding: 2px 8px;
          border-radius: 4px;
          width: fit-content;
        }

        h2 {
          margin: 0;
          font-size: 1.25rem;
          color: #f1f5f9;
        }
      }

      .doc-text {
        margin: 0;
        color: #cbd5e1;
        font-size: 0.85rem;
        line-height: 1.6;
      }
    }

    .flowchart-container {
      display: flex;
      align-items: stretch;
      gap: 12px;
      overflow-x: auto;
      padding: 12px 0;

      @media (max-width: 1100px) {
        flex-direction: column;
        .flow-arrow {
          transform: rotate(90deg);
          text-align: center;
          padding: 6px 0;
        }
      }
    }

    .flow-box {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 16px;
      flex: 1;
      min-width: 200px;
      display: flex;
      flex-direction: column;
      gap: 6px;

      .box-tag {
        font-size: 0.65rem;
        font-weight: 800;
        color: #6366f1;
        letter-spacing: 0.05em;
      }

      h3 {
        margin: 0;
        font-size: 0.95rem;
        color: #f8fafc;
      }

      p {
        margin: 0 0 8px;
        font-size: 0.72rem;
        color: #94a3b8;
      }

      ul {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;

        li {
          font-size: 0.72rem;
          color: #cbd5e1;
          line-height: 1.35;
        }
      }
    }

    .flow-arrow {
      color: #6366f1;
      font-size: 1.2rem;
      font-weight: bold;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .matrix-table-wrap {
      overflow-x: auto;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
    }

    .doc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.8rem;
      text-align: left;

      th {
        background: #162033;
        color: #94a3b8;
        padding: 10px 14px;
        font-weight: 700;
        font-size: 0.72rem;
        border-bottom: 1px solid #334155;
      }

      td {
        padding: 12px 14px;
        border-bottom: 1px solid #243048;
        color: #cbd5e1;
        line-height: 1.45;
      }
    }

    .math-box {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 16px;
      font-family: monospace;
      color: #38bdf8;
      font-size: 0.85rem;
      overflow-x: auto;
      line-height: 1.5;
    }

    .thresholds-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-top: 8px;

      .thresh-item {
        background: #1e293b;
        border: 1px solid #334155;
        border-radius: 8px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 4px;

        strong { font-size: 0.85rem; color: #f8fafc; }
        span { font-size: 0.75rem; color: #cbd5e1; font-family: monospace; }
        small { font-size: 0.7rem; color: #94a3b8; margin-top: 4px; }

        &.t-p1 { border-left: 4px solid #ef4444; strong { color: #f87171; } }
        &.t-p2 { border-left: 4px solid #f97316; strong { color: #fb923c; } }
        &.t-p3 { border-left: 4px solid #eab308; strong { color: #facc15; } }
        &.t-p4 { border-left: 4px solid #10b981; strong { color: #34d399; } }
      }
    }

    .roadmap-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
      margin-top: 6px;

      .roadmap-card {
        background: #1e293b;
        border: 1px solid #334155;
        border-radius: 10px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 6px;

        .step-lbl {
          font-size: 0.65rem;
          font-weight: 800;
          color: #38bdf8;
          letter-spacing: 0.05em;
        }

        h4 {
          margin: 0;
          font-size: 0.95rem;
          color: #f1f5f9;
        }

        p {
          margin: 0;
          font-size: 0.75rem;
          color: #cbd5e1;
          line-height: 1.4;
        }
      }
    }
  `]
})
export class MethodologyComponent {
  formulaText = 'RPI = (0.25 × N(V_crit) + 0.20 × N(C_neg) + 0.15 × N(S_dat) + 0.10 × E_net + 0.10 × N(V_tot) + 0.10 × N(H_inc) + 0.05 × N(D_aud) + 0.05 × N(Q_usr)) × 100';
}
