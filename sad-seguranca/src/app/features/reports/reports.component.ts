import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { ApplicationRisk, DataSensitivity } from '../../core/models/application-risk.model';
import { PriorityBadgeComponent } from '../../shared/components/priority-badge/priority-badge.component';
import { ClusterBadgeComponent } from '../../shared/components/cluster-badge/cluster-badge.component';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, PriorityBadgeComponent, ClusterBadgeComponent],
  template: `
    <div class="reports-container">
      <!-- Cabeçalho (Oculto na impressão) -->
      <div class="page-header no-print">
        <div class="header-text">
          <h1>Relatórios e Decisão</h1>
          <p class="header-sub">Documento operacional de priorização e registro da decisão de segurança.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" (click)="printReport()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 6 2 18 2 18 9"></polyline>
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
              <rect x="6" y="14" width="12" height="8"></rect>
            </svg>
            <span>Imprimir / Exportar PDF</span>
          </button>
        </div>
      </div>

      <!-- Barra de Seleção de Aplicação (Oculta na impressão) -->
      <div class="selection-bar no-print">
        <label for="appSelector">SELECIONE A APLICAÇÃO:</label>
        <select id="appSelector" [(ngModel)]="selectedAppId" (change)="onAppChange()" class="select-app">
          <option *ngFor="let app of applications" [value]="app.id">
            {{ app.name }} — Prioridade: {{ app.priorityLevel ?? 'Não avaliada' }} (RPI: {{ app.rpiScore !== null ? app.rpiScore : '—' }})
          </option>
        </select>
      </div>

      <!-- DOCUMENTO OPERACIONAL DE DECISÃO -->
      <div class="report-document" *ngIf="currentApp">
        <!-- SEÇÃO 1: RESUMO DA DECISÃO -->
        <section class="doc-section doc-header-block">
          <div class="header-main">
            <div class="app-identity">
              <span class="report-badge">RELATÓRIO DE DECISÃO DE RISCO</span>
              <h2>{{ currentApp.name }}</h2>
              <span class="app-meta">Código: {{ currentApp.code }} • Categoria: {{ currentApp.category }} • {{ currentApp.userCount | number }} usuários</span>
            </div>

            <div class="decision-outcome">
              <span class="outcome-label">Prioridade Atribuída</span>
              <div class="badge-row">
                <app-priority-badge [priority]="currentApp.priorityLevel"></app-priority-badge>
              </div>
              <span class="rpi-score-badge" *ngIf="currentApp.rpiScore !== null; else noRpiScore">
                Score RPI: <strong>{{ currentApp.rpiScore }}</strong> / 100
              </span>
              <ng-template #noRpiScore>
                <span class="rpi-score-badge">Score RPI: <strong>—</strong></span>
              </ng-template>
            </div>
          </div>

          <div class="asset-specs-grid">
            <div class="spec-card">
              <span class="spec-lbl">Exposição</span>
              <span class="spec-val" [class.danger]="currentApp.internetExposed">
                {{ currentApp.internetExposed ? 'Internet Pública' : 'Rede Interna' }}
              </span>
            </div>

            <div class="spec-card">
              <span class="spec-lbl">Criticidade do Negócio</span>
              <span class="spec-val">{{ currentApp.businessCriticality }}</span>
            </div>

            <div class="spec-card">
              <span class="spec-lbl">Sensibilidade dos Dados</span>
              <span class="spec-val">{{ formatSensitivity(currentApp.dataSensitivity) }}</span>
            </div>

            <div class="spec-card">
              <span class="spec-lbl">Perfil K-Means</span>
              <div style="margin-top: 2px;">
                <app-cluster-badge [clusterId]="currentApp.clusterId"></app-cluster-badge>
              </div>
            </div>
          </div>
        </section>

        <!-- SEÇÃO 2: FATORES DETERMINANTES -->
        <section class="doc-section">
          <div class="section-title-row">
            <h3>1. Fatores Determinantes da Pontuação</h3>
            <button class="text-btn no-print" (click)="toggleWeightsTable()">
              {{ showWeightsTable ? 'Ocultar tabela detalhada' : 'Exibir tabela de critérios e pesos' }}
            </button>
          </div>
          
          <ul class="factors-list" *ngIf="currentApp.keyFactors.length > 0; else noKeyFactors">
            <li *ngFor="let factor of currentApp.keyFactors">
              {{ factor }}
            </li>
          </ul>

          <ng-template #noKeyFactors>
            <div class="clean-box">
              <span>Não há informações de fatores determinantes disponíveis para esta aplicação.</span>
            </div>
          </ng-template>

          <!-- Tabela Secundária de Pesos e Critérios -->
          <div class="weights-table-container" *ngIf="showWeightsTable">
            <table class="simple-table">
              <thead>
                <tr>
                  <th>Critério</th>
                  <th>Valor Observado</th>
                  <th>Peso</th>
                  <th>Contribuição</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Vulnerabilidades Críticas</td>
                  <td>{{ currentApp.criticalVulnerabilities }} ativas</td>
                  <td>25%</td>
                  <td>{{ Math.min(currentApp.criticalVulnerabilities / 5, 1) * 25 | number:'1.1-1' }} pts</td>
                </tr>
                <tr>
                  <td>Criticidade de Negócio</td>
                  <td>{{ currentApp.businessCriticality }}</td>
                  <td>20%</td>
                  <td>{{ getCritScore(currentApp.businessCriticality) * 20 | number:'1.1-1' }} pts</td>
                </tr>
                <tr>
                  <td>Sensibilidade de Dados</td>
                  <td>{{ formatSensitivity(currentApp.dataSensitivity) }}</td>
                  <td>15%</td>
                  <td>{{ getSensScore(currentApp.dataSensitivity) * 15 | number:'1.1-1' }} pts</td>
                </tr>
                <tr>
                  <td>Exposição à Internet</td>
                  <td>{{ currentApp.internetExposed ? 'Sim' : 'Não' }}</td>
                  <td>10%</td>
                  <td>{{ currentApp.internetExposed ? 10 : 0 }} pts</td>
                </tr>
                <tr>
                  <td>Vulnerabilidades Totais</td>
                  <td>{{ currentApp.totalVulnerabilities }} vulns</td>
                  <td>10%</td>
                  <td>{{ Math.min(currentApp.totalVulnerabilities / 25, 1) * 10 | number:'1.1-1' }} pts</td>
                </tr>
                <tr>
                  <td>Dias sem Auditoria</td>
                  <td>{{ currentApp.daysSinceLastAudit }} dias</td>
                  <td>5%</td>
                  <td>{{ Math.min(currentApp.daysSinceLastAudit / 365, 1) * 5 | number:'1.1-1' }} pts</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- SEÇÃO 3: REGRAS ACIONADAS -->
        <section class="doc-section">
          <h3>2. Regras de Salvaguarda Acionadas</h3>
          
          <div class="rules-container" *ngIf="currentApp.triggeredRules.length > 0; else noRulesDoc">
            <div class="rule-card" *ngFor="let r of currentApp.triggeredRules" [class.rule-crit]="r.severity === 'CRITICAL'">
              <div class="rule-top">
                <span class="rule-code-badge">{{ r.code }}</span>
                <strong>{{ r.title }}</strong>
              </div>
              <p class="rule-desc">{{ r.description }}</p>
              <span class="rule-effect"><strong>Impacto na prioridade:</strong> {{ r.impact }}</span>
            </div>
          </div>

          <ng-template #noRulesDoc>
            <div class="clean-box">
              <span>{{ currentApp.rpiScore !== null ? 'Nenhuma regra de salvaguarda restritiva acionada. A prioridade seguiu a pontuação ponderada padrão.' : 'Aplicação ainda não possui avaliação oficial registrada.' }}</span>
            </div>
          </ng-template>
        </section>

        <!-- SEÇÃO 4: PLANO DE AÇÃO -->
        <section class="doc-section">
          <h3>3. Plano de Ação e Mitigação</h3>
          <p class="action-intro">Ações prescritivas recomendadas com base no nível de prioridade e fatores críticos identificados:</p>

          <div class="action-steps" *ngIf="currentApp.recommendedActions.length > 0; else noRecommendedActions">
            <div class="step-card" *ngFor="let action of currentApp.recommendedActions; let i = index">
              <span class="step-num">0{{ i + 1 }}</span>
              <p class="step-text">{{ action }}</p>
            </div>
          </div>

          <ng-template #noRecommendedActions>
            <div class="clean-box">
              <span>Não há recomendações de plano de ação disponíveis para esta aplicação.</span>
            </div>
          </ng-template>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .reports-container {
      padding: 28px 32px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;

      h1 {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: -0.01em;
      }

      .header-sub {
        margin: 4px 0 0;
        color: #94a3b8;
        font-size: 0.85rem;
      }
    }

    .header-actions {
      display: flex;
      gap: 10px;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 0.825rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
      border: none;

      &.btn-secondary {
        background: #131c2e;
        color: #cbd5e1;
        border: 1px solid #243048;
        &:hover { background: #1a253c; color: white; }
      }
    }

    .selection-bar {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      gap: 12px;

      label {
        font-size: 0.72rem;
        font-weight: 600;
        color: #64748b;
      }

      .select-app {
        background: #131c2e;
        border: 1px solid #243048;
        color: #f8fafc;
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 0.85rem;
        outline: none;
        min-width: 300px;
        &:focus { border-color: #3b82f6; }
      }
    }

    .report-document {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      padding: 32px;
      display: flex;
      flex-direction: column;
      gap: 28px;
    }

    .doc-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-bottom: 24px;
      border-bottom: 1px solid #1a2234;

      &:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }

      h3 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
        color: #f1f5f9;
      }

      .section-title-row {
        display: flex;
        justify-content: space-between;
        align-items: center;

        .text-btn {
          background: transparent;
          border: none;
          color: #38bdf8;
          font-size: 0.75rem;
          cursor: pointer;
          &:hover { text-decoration: underline; }
        }
      }
    }

    .doc-header-block {
      .header-main {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 16px;
      }

      .report-badge {
        font-size: 0.65rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: #60a5fa;
        display: block;
        margin-bottom: 4px;
      }

      h2 {
        margin: 0;
        font-size: 1.35rem;
        color: #f8fafc;
      }

      .app-meta {
        font-size: 0.75rem;
        color: #64748b;
      }

      .decision-outcome {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;

        .outcome-label {
          font-size: 0.68rem;
          color: #64748b;
          text-transform: uppercase;
        }

        .rpi-score-badge {
          font-size: 0.8rem;
          color: #94a3b8;

          strong {
            color: #f8fafc;
            font-size: 0.95rem;
          }
        }
      }
    }

    .asset-specs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 10px;

      .spec-card {
        background: #131c2e;
        border: 1px solid #1e293b;
        border-radius: 6px;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 2px;

        .spec-lbl {
          font-size: 0.68rem;
          color: #64748b;
          text-transform: uppercase;
        }

        .spec-val {
          font-size: 0.8rem;
          font-weight: 600;
          color: #f1f5f9;

          &.danger { color: #f87171; }
        }
      }
    }

    .factors-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;

      li {
        background: #131c2e;
        border-left: 3px solid #3b82f6;
        padding: 8px 12px;
        border-radius: 4px;
        font-size: 0.8rem;
        color: #cbd5e1;
      }
    }

    .weights-table-container {
      margin-top: 8px;
      overflow-x: auto;
    }

    .simple-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.78rem;

      th {
        background: #131c2e;
        color: #64748b;
        padding: 8px 10px;
        font-weight: 600;
        text-align: left;
        border-bottom: 1px solid #1e293b;
      }

      td {
        padding: 8px 10px;
        color: #cbd5e1;
        border-bottom: 1px solid #131c2e;
      }
    }

    .rules-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .rule-card {
      background: #131c2e;
      border-left: 3px solid #f59e0b;
      border-radius: 4px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;

      &.rule-crit {
        border-left-color: #ef4444;
      }

      .rule-top {
        display: flex;
        align-items: center;
        gap: 8px;

        .rule-code-badge {
          background: #090d16;
          color: #38bdf8;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 2px 6px;
          border-radius: 4px;
        }

        strong {
          font-size: 0.825rem;
          color: #f8fafc;
        }
      }

      .rule-desc {
        margin: 0;
        font-size: 0.75rem;
        color: #94a3b8;
      }

      .rule-effect {
        font-size: 0.72rem;
        color: #fca5a5;
      }
    }

    .clean-box {
      font-size: 0.78rem;
      color: #64748b;
    }

    .action-intro {
      margin: 0;
      font-size: 0.8rem;
      color: #94a3b8;
    }

    .action-steps {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .step-card {
        background: #131c2e;
        border: 1px solid #1e293b;
        border-radius: 6px;
        padding: 10px 14px;
        display: flex;
        align-items: center;
        gap: 12px;

        .step-num {
          font-size: 0.75rem;
          font-weight: 700;
          color: #3b82f6;
        }

        .step-text {
          margin: 0;
          font-size: 0.8rem;
          color: #cbd5e1;
        }
      }
    }

    @media print {
      .no-print { display: none !important; }
      body { background: white !important; color: black !important; }
      .reports-container { padding: 0 !important; }
      .report-document {
        border: none !important;
        background: transparent !important;
        color: black !important;
        padding: 0 !important;
      }
      .doc-section, .spec-card, .factors-list li, .step-card {
        background: #f8fafc !important;
        color: black !important;
        border-color: #cbd5e1 !important;
      }
    }
  `]
})
export class ReportsComponent implements OnInit {
  private appDataService = inject(ApplicationDataService);
  private route = inject(ActivatedRoute);

  Math = Math;
  applications: ApplicationRisk[] = [];
  selectedAppId = '';
  currentApp?: ApplicationRisk;
  showWeightsTable = false;

  ngOnInit(): void {
    this.appDataService.applications$.subscribe(apps => {
      this.applications = apps;

      this.route.queryParams.subscribe(params => {
        if (params['id'] && this.applications.some(a => a.id === params['id'])) {
          this.selectedAppId = params['id'];
        } else if ((!this.selectedAppId || !this.applications.some(a => a.id === this.selectedAppId)) && this.applications.length > 0) {
          this.selectedAppId = this.applications[0].id;
        }
        this.loadCurrentApp();
      });
    });
  }

  loadCurrentApp(): void {
    this.currentApp = this.appDataService.getApplicationById(this.selectedAppId);
  }

  onAppChange(): void {
    this.loadCurrentApp();
  }

  toggleWeightsTable(): void {
    this.showWeightsTable = !this.showWeightsTable;
  }

  getCritScore(crit: string): number {
    switch (crit) {
      case 'VITAL': return 1.0;
      case 'ALTA': return 0.75;
      case 'MEDIA': return 0.5;
      case 'BAIXA': return 0.25;
      default: return 0.25;
    }
  }

  getSensScore(sens: DataSensitivity): number {
    switch (sens) {
      case 'RESTRITO_LGPD': return 1.0;
      case 'CONFIDENCIAL': return 0.75;
      case 'INTERNO': return 0.5;
      case 'PUBLICO': return 0.25;
      default: return 0.25;
    }
  }

  formatSensitivity(sens: DataSensitivity): string {
    switch (sens) {
      case 'RESTRITO_LGPD': return 'Restrito (LGPD)';
      case 'CONFIDENCIAL': return 'Confidencial';
      case 'INTERNO': return 'Interno';
      case 'PUBLICO': return 'Público';
      default: return sens;
    }
  }

  printReport(): void {
    window.print();
  }
}
