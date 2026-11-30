import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { ApplicationRisk, BusinessCriticality, DataSensitivity } from '../../core/models/application-risk.model';
import { PriorityBadgeComponent } from '../../shared/components/priority-badge/priority-badge.component';
import { ClusterBadgeComponent } from '../../shared/components/cluster-badge/cluster-badge.component';

@Component({
  selector: 'app-simulation',
  standalone: true,
  imports: [CommonModule, FormsModule, PriorityBadgeComponent, ClusterBadgeComponent],
  template: `
    <div class="simulation-container sad-route-view">
      <!-- Cabeçalho -->
      <div class="page-header">
        <div class="header-text">
          <h1>Módulo de Simulação</h1>
          <p class="header-sub">Avalie o impacto da alteração de parâmetros sobre a pontuação, o perfil de risco e a prioridade final.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" (click)="resetDraft()">Restaurar Original</button>
          <button class="btn btn-primary" (click)="goBackToDashboard()">Voltar ao Dashboard</button>
        </div>
      </div>

      <!-- Barra de Cenários Rápidos -->
      <div class="presets-bar">
        <span class="preset-label">Cenários rápidos:</span>
        <div class="preset-group">
          <button class="preset-btn" (click)="applyPreset('PATCH_CRITICAL')">Remediar Vulns Críticas</button>
          <button class="preset-btn" (click)="applyPreset('ISOLATE_PERIMETER')">Blindar Perímetro (VPN)</button>
          <button class="preset-btn" (click)="applyPreset('AUDIT_COMPLETED')">Auditoria Concluída</button>
        </div>
      </div>

      <!-- Layout de Duas Colunas -->
      <div class="simulation-layout sad-fade-in" *ngIf="baselineApp && simulatedApp">
        <!-- COLUNA 1: PARÂMETROS DA SIMULAÇÃO -->
        <div class="panel-box">
          <div class="panel-header">
            <h2>Parâmetros da Aplicação</h2>
          </div>

          <!-- Seletor de Aplicação -->
          <div class="form-item">
            <label for="appSelect">Aplicação em análise</label>
            <select id="appSelect" [(ngModel)]="selectedAppId" (change)="onAppChange()" class="select-field highlight-select">
              <option *ngFor="let app of applications" [value]="app.id">
                {{ app.name }} ({{ app.category }}) — Prioridade: {{ app.priorityLevel ?? 'Não avaliada' }}
              </option>
            </select>
          </div>

          <!-- Indicadores Principais -->
          <div class="indicators-group">
            <!-- 1. Vulns Críticas -->
            <div class="control-row">
              <div class="label-row">
                <label>Vulnerabilidades Críticas</label>
                <span class="val-badge" [class.danger]="simulatedApp.criticalVulnerabilities > 0">
                  {{ simulatedApp.criticalVulnerabilities }}
                </span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="8" 
                [(ngModel)]="simulatedApp.criticalVulnerabilities" 
                (ngModelChange)="onCriticalVulnsInput($event)"
                class="slider slider-danger"
              />
            </div>

            <!-- 2. Vulns Totais -->
            <div class="control-row">
              <div class="label-row">
                <label>Vulnerabilidades Totais</label>
                <span class="val-badge">{{ simulatedApp.totalVulnerabilities }}</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="30" 
                [(ngModel)]="simulatedApp.totalVulnerabilities" 
                (ngModelChange)="onTotalVulnsInput($event)"
                class="slider"
              />
            </div>

            <!-- 3. Exposição à Internet -->
            <div class="toggle-row">
              <div class="toggle-info">
                <label>Exposição Direta à Internet</label>
                <span class="toggle-sub">{{ simulatedApp.internetExposed ? 'Exposta publicamente' : 'Restrita à rede interna' }}</span>
              </div>
              <label class="switch">
                <input 
                  type="checkbox" 
                  [(ngModel)]="simulatedApp.internetExposed" 
                  (change)="recalculate()"
                />
                <span class="slider-round"></span>
              </label>
            </div>

            <!-- 4. Criticidade do Negócio -->
            <div class="form-item">
              <label>Criticidade para o Negócio</label>
              <select [(ngModel)]="simulatedApp.businessCriticality" (change)="recalculate()" class="select-field">
                <option value="BAIXA">Baixa</option>
                <option value="MEDIA">Média</option>
                <option value="ALTA">Alta</option>
                <option value="VITAL">Vital</option>
              </select>
            </div>

            <!-- 5. Sensibilidade dos Dados -->
            <div class="form-item">
              <label>Sensibilidade dos Dados</label>
              <select [(ngModel)]="simulatedApp.dataSensitivity" (change)="recalculate()" class="select-field">
                <option value="PUBLICO">Público</option>
                <option value="INTERNO">Interno</option>
                <option value="CONFIDENCIAL">Confidencial</option>
                <option value="RESTRITO_LGPD">Restrito (LGPD)</option>
              </select>
            </div>
          </div>

          <!-- Parâmetros Secundários Colapsáveis -->
          <div class="secondary-section">
            <button class="toggle-secondary-btn" (click)="toggleSecondary()">
              {{ showSecondary ? '▲ Ocultar parâmetros secundários' : '▼ Exibir parâmetros secundários (auditoria, incidentes)' }}
            </button>

            <div class="secondary-controls" *ngIf="showSecondary">
              <div class="control-row">
                <div class="label-row">
                  <label>Dias sem Auditoria</label>
                  <span class="val-badge">{{ simulatedApp.daysSinceLastAudit }} dias</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="450" 
                  step="15"
                  [(ngModel)]="simulatedApp.daysSinceLastAudit" 
                  (input)="recalculate()"
                  class="slider"
                />
              </div>

              <div class="control-row">
                <div class="label-row">
                  <label>Incidentes no Último Ano</label>
                  <span class="val-badge">{{ simulatedApp.incidentHistory }}</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="5" 
                  [(ngModel)]="simulatedApp.incidentHistory" 
                  (input)="recalculate()"
                  class="slider"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- COLUNA 2: RESULTADO COMPARATIVO -->
        <div class="panel-box">
          <div class="panel-header">
            <h2>Resultado Comparativo</h2>
          </div>

          <!-- Comparativo RPI e Prioridade -->
          <div class="comparison-grid">
            <!-- RPI -->
            <div class="comp-card">
              <span class="comp-label">Score RPI</span>
              <div class="comp-values">
                <div class="comp-side">
                  <span class="state-tag">Atual</span>
                  <span class="val-num">{{ baselineApp.rpiScore !== null ? baselineApp.rpiScore : '—' }}</span>
                </div>
                <span class="comp-arrow">➔</span>
                <div class="comp-side">
                  <span class="state-tag">Simulado</span>
                  <span class="val-num" [class.improved]="isRpiImproved" [class.worsened]="isRpiWorsened">
                    {{ simulatedApp.rpiScore !== null ? simulatedApp.rpiScore : '—' }}
                  </span>
                </div>
              </div>
              <div class="delta-tag" [class.good]="scoreDelta < 0" [class.bad]="scoreDelta > 0" *ngIf="baselineApp.rpiScore !== null; else noOfficialScore">
                {{ scoreDelta > 0 ? '+' + scoreDelta : scoreDelta }} pts
              </div>
              <ng-template #noOfficialScore>
                <div class="delta-tag">Aplicação ainda não possui avaliação oficial</div>
              </ng-template>
            </div>

            <!-- Prioridade -->
            <div class="comp-card">
              <span class="comp-label">Nível de Prioridade</span>
              <div class="comp-values">
                <div class="comp-side">
                  <span class="state-tag">Atual</span>
                  <app-priority-badge [priority]="baselineApp.priorityLevel"></app-priority-badge>
                </div>
                <span class="comp-arrow">➔</span>
                <div class="comp-side">
                  <span class="state-tag">Simulado</span>
                  <app-priority-badge [priority]="simulatedApp.priorityLevel"></app-priority-badge>
                </div>
              </div>
              <span class="prio-change-text" *ngIf="baselineApp.priorityLevel !== null && simulatedApp.priorityLevel !== baselineApp.priorityLevel">
                Alteração de prioridade
              </span>
              <span class="prio-change-text" *ngIf="baselineApp.priorityLevel === null">
                Aplicação ainda não possui avaliação oficial
              </span>
            </div>
          </div>

          <!-- Perfil K-Means -->
          <div class="cluster-comp-card">
            <span class="section-sublabel">Perfil de Risco (K-Means)</span>
            <div class="cluster-change-row">
              <app-cluster-badge [clusterId]="baselineApp.clusterId"></app-cluster-badge>
              <span class="comp-arrow">➔</span>
              <app-cluster-badge [clusterId]="simulatedApp.clusterId"></app-cluster-badge>
            </div>
          </div>

          <!-- Regras Acionadas -->
          <div class="rules-box">
            <span class="section-sublabel">Regras de Decisão Acionadas</span>
            
            <div class="rules-list" *ngIf="simulatedApp.triggeredRules.length > 0; else noRules">
              <div class="rule-entry" *ngFor="let r of simulatedApp.triggeredRules" [class.crit]="r.severity === 'CRITICAL'">
                <div class="rule-head">
                  <strong>{{ r.title }}</strong>
                  <span class="rule-badge">{{ r.code }}</span>
                </div>
                <p class="rule-impact">{{ r.impact }}</p>
              </div>
            </div>

            <ng-template #noRules>
              <div class="empty-rules">
                <span>Nenhuma regra de salvaguarda acionada neste cenário.</span>
              </div>
            </ng-template>
          </div>

          <!-- Recomendação Resultante -->
          <div class="rec-box">
            <span class="section-sublabel">Recomendação do Sistema</span>
            <p class="rec-summary">
              {{ getConciseSummary() }}
            </p>
            <ul class="rec-bullets">
              <li *ngFor="let act of simulatedApp.recommendedActions">
                {{ act }}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .simulation-container {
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
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 0.825rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
      border: none;

      &.btn-primary {
        background: #2563eb;
        color: white;
        &:hover { background: #1d4ed8; }
      }

      &.btn-secondary {
        background: #131c2e;
        color: #cbd5e1;
        border: 1px solid #243048;
        &:hover { background: #1a253c; color: white; }
      }
    }

    .presets-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      background: #0f1624;
      border: 1px solid #1a2234;
      padding: 10px 16px;
      border-radius: 8px;
      flex-wrap: wrap;

      .preset-label {
        font-size: 0.75rem;
        color: #64748b;
        font-weight: 600;
      }

      .preset-group {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .preset-btn {
        background: #131c2e;
        border: 1px solid #243048;
        color: #94a3b8;
        padding: 5px 10px;
        border-radius: 4px;
        font-size: 0.72rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s;

        &:hover {
          color: #f1f5f9;
          border-color: #3b82f6;
        }
      }
    }

    .simulation-layout {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;

      @media (max-width: 960px) {
        grid-template-columns: 1fr;
      }
    }

    .panel-box {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 20px;
      transition: border-color 180ms ease;
    }

    .panel-header {
      h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
        color: #f1f5f9;
      }
    }

    .form-item {
      display: flex;
      flex-direction: column;
      gap: 6px;

      label {
        font-size: 0.78rem;
        font-weight: 500;
        color: #94a3b8;
      }

      .select-field {
        background: #131c2e;
        border: 1px solid #243048;
        color: #f8fafc;
        padding: 8px 12px;
        border-radius: 6px;
        font-size: 0.85rem;
        outline: none;
        &:focus { border-color: #3b82f6; }

        &.highlight-select {
          font-weight: 600;
        }
      }
    }

    .indicators-group {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .control-row {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .label-row {
        display: flex;
        justify-content: space-between;
        align-items: center;

        label {
          font-size: 0.78rem;
          color: #cbd5e1;
        }

        .val-badge {
          font-size: 0.75rem;
          font-weight: 600;
          color: #f8fafc;

          &.danger {
            color: #ef4444;
          }
        }
      }

      .slider {
        width: 100%;
        accent-color: #3b82f6;
        cursor: pointer;

        &.slider-danger {
          accent-color: #ef4444;
        }
      }
    }

    .toggle-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid #1a2234;
      border-bottom: 1px solid #1a2234;

      .toggle-info {
        display: flex;
        flex-direction: column;

        label {
          font-size: 0.8rem;
          font-weight: 500;
          color: #f1f5f9;
        }

        .toggle-sub {
          font-size: 0.7rem;
          color: #64748b;
        }
      }
    }

    /* Switch */
    .switch {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 22px;

      input { opacity: 0; width: 0; height: 0; }

      .slider-round {
        position: absolute;
        cursor: pointer;
        top: 0; left: 0; right: 0; bottom: 0;
        background-color: #243048;
        transition: .2s;
        border-radius: 22px;

        &:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 3px;
          bottom: 3px;
          background-color: white;
          transition: .2s;
          border-radius: 50%;
        }
      }

      input:checked + .slider-round {
        background-color: #ef4444;
      }

      input:checked + .slider-round:before {
        transform: translateX(22px);
      }
    }

    .secondary-section {
      border-top: 1px solid #1a2234;
      padding-top: 12px;

      .toggle-secondary-btn {
        background: transparent;
        border: none;
        color: #38bdf8;
        font-size: 0.75rem;
        cursor: pointer;
        padding: 0;
        margin-bottom: 12px;
      }

      .secondary-controls {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
    }

    .comparison-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    .comp-card {
      background: #131c2e;
      border: 1px solid #1e293b;
      border-radius: 6px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;

      .comp-label {
        font-size: 0.7rem;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
      }

      .comp-values {
        display: flex;
        align-items: center;
        justify-content: space-between;

        .comp-side {
          display: flex;
          flex-direction: column;

          .state-tag {
            font-size: 0.65rem;
            color: #64748b;
          }

          .val-num {
            font-size: 1.35rem;
            font-weight: 700;
            color: #94a3b8;

            &.improved { color: #10b981; }
            &.worsened { color: #ef4444; }
          }
        }

        .comp-arrow {
          color: #3b82f6;
          font-weight: 600;
        }
      }

      .delta-tag {
        font-size: 0.72rem;
        font-weight: 600;
        color: #94a3b8;

        &.good { color: #10b981; }
        &.bad { color: #ef4444; }
      }

      .prio-change-text {
        font-size: 0.7rem;
        color: #38bdf8;
      }
    }

    .cluster-comp-card {
      background: #131c2e;
      border: 1px solid #1e293b;
      border-radius: 6px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;

      .cluster-change-row {
        display: flex;
        align-items: center;
        gap: 10px;

        .comp-arrow {
          color: #64748b;
        }
      }
    }

    .section-sublabel {
      font-size: 0.72rem;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .rules-box {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .rules-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .rule-entry {
        background: #131c2e;
        border-left: 3px solid #f59e0b;
        padding: 8px 10px;
        border-radius: 4px;

        &.crit {
          border-left-color: #ef4444;
        }

        .rule-head {
          display: flex;
          justify-content: space-between;
          align-items: center;

          strong {
            font-size: 0.78rem;
            color: #f1f5f9;
          }

          .rule-badge {
            font-size: 0.65rem;
            color: #94a3b8;
          }
        }

        .rule-impact {
          margin: 2px 0 0;
          font-size: 0.72rem;
          color: #38bdf8;
        }
      }

      .empty-rules {
        font-size: 0.75rem;
        color: #64748b;
      }
    }

    .rec-box {
      display: flex;
      flex-direction: column;
      gap: 6px;
      border-top: 1px solid #1a2234;
      padding-top: 12px;

      .rec-summary {
        margin: 0;
        font-size: 0.78rem;
        color: #cbd5e1;
        line-height: 1.4;
      }

      .rec-bullets {
        margin: 4px 0 0;
        padding-left: 18px;
        font-size: 0.75rem;
        color: #94a3b8;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
    }
  `]
})
export class SimulationComponent implements OnInit {
  private appDataService = inject(ApplicationDataService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  applications: ApplicationRisk[] = [];
  selectedAppId = '';

  baselineApp!: ApplicationRisk;
  simulatedApp!: ApplicationRisk;
  showSecondary = false;

  ngOnInit(): void {
    this.appDataService.applications$.subscribe(apps => {
      this.applications = apps;

      this.route.queryParams.subscribe(params => {
        if (params['id'] && this.applications.some(a => a.id === params['id'])) {
          this.selectedAppId = params['id'];
        } else if ((!this.selectedAppId || !this.applications.some(a => a.id === this.selectedAppId)) && this.applications.length > 0) {
          this.selectedAppId = this.applications[0].id;
        }
        this.loadApplication();
      });
    });
  }

  loadApplication(): void {
    const found = this.appDataService.getApplicationById(this.selectedAppId);
    if (found) {
      this.baselineApp = JSON.parse(JSON.stringify(found));
      this.simulatedApp = JSON.parse(JSON.stringify(found));
      if (this.simulatedApp.totalVulnerabilities < this.simulatedApp.criticalVulnerabilities) {
        this.simulatedApp.totalVulnerabilities = this.simulatedApp.criticalVulnerabilities;
      }
      this.recalculate();
    }
  }

  onAppChange(): void {
    this.loadApplication();
  }

  onCriticalVulnsInput(newValue: number): void {
    if (!this.simulatedApp) return;
    const crit = Math.min(8, Math.max(0, Number(newValue)));
    this.simulatedApp.criticalVulnerabilities = crit;
    if (this.simulatedApp.totalVulnerabilities < crit) {
      this.simulatedApp.totalVulnerabilities = Math.min(30, crit);
    }
    this.recalculate();
  }

  onTotalVulnsInput(newValue: number): void {
    if (!this.simulatedApp) return;
    const total = Math.min(30, Math.max(0, Number(newValue)));
    this.simulatedApp.totalVulnerabilities = total;
    if (this.simulatedApp.criticalVulnerabilities > total) {
      this.simulatedApp.criticalVulnerabilities = Math.min(8, total);
    }
    this.recalculate();
  }

  recalculate(): void {
    if (!this.simulatedApp) return;
    this.simulatedApp = this.appDataService.simulateApplication(this.simulatedApp);
  }

  get isRpiImproved(): boolean {
    if (!this.baselineApp || !this.simulatedApp) return false;
    if (this.baselineApp.rpiScore === null || this.simulatedApp.rpiScore === null) return false;
    return this.simulatedApp.rpiScore < this.baselineApp.rpiScore;
  }

  get isRpiWorsened(): boolean {
    if (!this.baselineApp || !this.simulatedApp) return false;
    if (this.baselineApp.rpiScore === null || this.simulatedApp.rpiScore === null) return false;
    return this.simulatedApp.rpiScore > this.baselineApp.rpiScore;
  }

  get scoreDelta(): number {
    if (!this.baselineApp || !this.simulatedApp) return 0;
    if (this.baselineApp.rpiScore === null || this.simulatedApp.rpiScore === null) return 0;
    return Math.round((this.simulatedApp.rpiScore - this.baselineApp.rpiScore) * 10) / 10;
  }

  toggleSecondary(): void {
    this.showSecondary = !this.showSecondary;
  }

  applyPreset(preset: 'PATCH_CRITICAL' | 'ISOLATE_PERIMETER' | 'AUDIT_COMPLETED'): void {
    if (!this.simulatedApp) return;

    switch (preset) {
      case 'PATCH_CRITICAL':
        this.simulatedApp.criticalVulnerabilities = 0;
        this.simulatedApp.totalVulnerabilities = Math.max(0, this.simulatedApp.totalVulnerabilities - 5);
        break;
      case 'ISOLATE_PERIMETER':
        this.simulatedApp.internetExposed = false;
        break;
      case 'AUDIT_COMPLETED':
        this.simulatedApp.daysSinceLastAudit = 0;
        break;
    }

    this.recalculate();
  }

  resetDraft(): void {
    this.loadApplication();
  }

  goBackToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  getConciseSummary(): string {
    if (!this.baselineApp || !this.simulatedApp) return '';
    if (this.baselineApp.rpiScore === null || this.baselineApp.priorityLevel === null) {
      return `A aplicação ainda não possui avaliação oficial. Na simulação local, obteve prioridade ${this.simulatedApp.priorityLevel} e RPI ${this.simulatedApp.rpiScore}.`;
    }
    if (this.simulatedApp.priorityLevel !== this.baselineApp.priorityLevel) {
      return `A prioridade foi alterada de ${this.baselineApp.priorityLevel} para ${this.simulatedApp.priorityLevel} devido à variação de ${this.scoreDelta} pontos no RPI e reavaliação das salvaguardas.`;
    }
    return `A prioridade permaneceu em ${this.simulatedApp.priorityLevel}. O RPI variou em ${this.scoreDelta} pontos.`;
  }
}
