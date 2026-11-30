import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { PermissionService } from '../../core/services/permission.service';
import { ApplicationRequest } from '../../core/models/api-contracts.model';
import { ApplicationRisk, BusinessCriticality, DataSensitivity } from '../../core/models/application-risk.model';
import { PriorityBadgeComponent } from '../../shared/components/priority-badge/priority-badge.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, PriorityBadgeComponent],
  template: `
    <div class="dashboard-container sad-route-view">
      <!-- Cabeçalho -->
      <div class="page-header">
        <div class="header-text">
          <h1>Dashboard Principal</h1>
          <p class="header-sub">Visão consolidada da carteira e priorização de aplicações corporativas.</p>
        </div>
        <div class="header-actions">
          <button *ngIf="canRunSimulation" class="btn btn-secondary" (click)="goToSimulation()">Simulação What-If</button>
          <button *ngIf="canViewReports" class="btn btn-primary" (click)="goToReports()">Relatórios e Decisão</button>
        </div>
      </div>

      <!-- 1. INDICADORES PRINCIPAIS -->
      <section class="kpi-section" *ngIf="summary$ | async as summary">
        <div class="kpi-grid">
          <!-- Total de Aplicações -->
          <div class="kpi-card">
            <span class="kpi-title">Aplicações Monitoradas</span>
            <div class="kpi-value">{{ summary.totalApplications }}</div>
            <span class="kpi-foot">Ativos em inventário</span>
          </div>

          <!-- Aplicações Críticas P1 -->
          <div class="kpi-card highlight-danger">
            <span class="kpi-title">Aplicações Críticas (P1)</span>
            <div class="kpi-value text-danger">{{ summary.priorityDistribution.P1 }}</div>
            <span class="kpi-foot">Atenção prioritária requerida</span>
          </div>

          <!-- Risco Geral da Carteira -->
          <div class="kpi-card">
            <span class="kpi-title">Risco Médio da Carteira</span>
            <div class="kpi-value text-blue">{{ summary.rpiMean }} <span class="unit">pts</span></div>
            <span class="kpi-foot">Escala RPI de 0 a 100</span>
          </div>

          <!-- Distribuição por Prioridade -->
          <div class="kpi-card">
            <span class="kpi-title">Distribuição por Prioridade</span>
            <div class="priority-mini-bar">
              <div class="bar-seg p1" [style.width.%]="summary.assessedApplications > 0 ? (summary.priorityDistribution.P1 / summary.assessedApplications) * 100 : 0" title="P1 - Crítica"></div>
              <div class="bar-seg p2" [style.width.%]="summary.assessedApplications > 0 ? (summary.priorityDistribution.P2 / summary.assessedApplications) * 100 : 0" title="P2 - Alta"></div>
              <div class="bar-seg p3" [style.width.%]="summary.assessedApplications > 0 ? (summary.priorityDistribution.P3 / summary.assessedApplications) * 100 : 0" title="P3 - Média"></div>
              <div class="bar-seg p4" [style.width.%]="summary.assessedApplications > 0 ? (summary.priorityDistribution.P4 / summary.assessedApplications) * 100 : 0" title="P4 - Baixa"></div>
            </div>
            <div class="priority-legend">
              <span class="leg-item"><span class="dot p1"></span>P1: {{ summary.priorityDistribution.P1 }}</span>
              <span class="leg-item"><span class="dot p2"></span>P2: {{ summary.priorityDistribution.P2 }}</span>
              <span class="leg-item"><span class="dot p3"></span>P3: {{ summary.priorityDistribution.P3 }}</span>
              <span class="leg-item"><span class="dot p4"></span>P4: {{ summary.priorityDistribution.P4 }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. PERFIS DE RISCO (K-MEANS) COMPACTO -->
      <section class="clusters-section" *ngIf="clusterProfiles$ | async as profiles">
        <div class="section-header">
          <h2>Perfis de Risco Identificados (K-Means)</h2>
          <button class="text-link-btn" (click)="toggleCentroids()">
            {{ showCentroids ? 'Ocultar centróides' : 'Ver detalhes dos centróides' }}
          </button>
        </div>

        <div class="compact-clusters-grid">
          <div class="cluster-summary-box" *ngFor="let c of profiles" [style.borderLeftColor]="c.color">
            <div class="cluster-top-line">
              <span class="cluster-title" [style.color]="c.color">{{ c.name }}</span>
              <span class="cluster-count-badge">{{ c.appCount }} apps</span>
            </div>
            <p class="cluster-brief">{{ c.description }}</p>

            <!-- Centróides secundários (visível apenas sob demanda) -->
            <div class="centroids-expanded" *ngIf="showCentroids">
              <span class="centroid-line">Vuln. Crítica: <strong>{{ c.centroid.criticalVulnNorm }}</strong></span>
              <span class="centroid-line">Sensibilidade: <strong>{{ c.centroid.dataSensitivityNorm }}</strong></span>
              <span class="centroid-line">Exposição Web: <strong>{{ c.centroid.internetExposedNorm }}</strong></span>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. TABELA DE APLICAÇÕES PRIORITÁRIAS -->
      <section class="table-section">
        <div class="table-toolbar">
          <div class="toolbar-left">
            <h2>Aplicações Prioritárias</h2>
            <span class="table-count">({{ filteredApplications.length }} exibidas)</span>
          </div>

          <div class="toolbar-filters">
            <div class="search-wrap">
              <input 
                type="text" 
                [(ngModel)]="searchQuery" 
                placeholder="Buscar por código, nome ou categoria..."
                class="search-field"
              />
            </div>

            <select [(ngModel)]="selectedPriorityFilter" class="filter-dropdown">
              <option value="ALL">Todas as Prioridades</option>
              <option value="P1">P1 - Crítica</option>
              <option value="P2">P2 - Alta</option>
              <option value="P3">P3 - Média</option>
              <option value="P4">P4 - Baixa</option>
              <option value="UNASSESSED">Não avaliadas</option>
            </select>

            <button *ngIf="canCreateApplication" class="btn btn-primary" (click)="openCreateModal()">+ Nova Aplicação</button>
          </div>
        </div>

        <div class="feedback-banner sad-fade-slide-up" *ngIf="feedbackMessage" [ngClass]="'feedback-' + feedbackType">
          <span>{{ feedbackMessage }}</span>
          <button class="feedback-close" (click)="clearFeedback()" aria-label="Fechar aviso">✕</button>
        </div>

        <div class="table-container sad-table-reveal">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 50px;">Pos</th>
                <th>Aplicação</th>
                <th>Exposição</th>
                <th>Criticidade</th>
                <th>Vuln. Críticas</th>
                <th>Score RPI</th>
                <th>Prioridade</th>
                <th style="text-align: right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let app of filteredApplications; let i = index" [class.row-crit]="app.priorityLevel === 'P1'">
                <td class="pos-num">#{{ i + 1 }}</td>
                <td>
                  <div class="app-info">
                    <span class="app-title">{{ app.name }}</span>
                    <span class="app-sub">{{ app.code }}{{ app.category ? ' • ' + app.category : '' }}</span>
                  </div>
                </td>
                <td>
                  <span class="badge-exp" [class.web]="app.internetExposed">
                    {{ app.internetExposed ? 'Internet' : 'Interna' }}
                  </span>
                </td>
                <td>
                  <span class="text-crit">{{ app.businessCriticality }}</span>
                </td>
                <td>
                  <span class="vuln-count" [class.has-crit]="app.criticalVulnerabilities > 0">
                    {{ app.criticalVulnerabilities }}
                  </span>
                  <span class="vuln-total">/ {{ app.totalVulnerabilities }}</span>
                </td>
                <td>
                  <span class="rpi-score-val">{{ app.rpiScore !== null ? app.rpiScore : '—' }}</span>
                </td>
                <td>
                  <app-priority-badge [priority]="app.priorityLevel"></app-priority-badge>
                </td>
                <td style="text-align: right;">
                  <div class="table-actions">
                    <button
                      *ngIf="canEvaluateRisk"
                      class="action-btn action-eval"
                      (click)="evaluateApp(app)"
                      [disabled]="busyAppId === app.id"
                      title="Executar avaliação oficial de risco">
                      {{ busyAppId === app.id && busyAction === 'evaluate' ? 'Avaliando...' : (app.rpiScore === null ? 'Avaliar' : 'Reavaliar') }}
                    </button>
                    <button
                      *ngIf="canEditApplication"
                      class="action-btn"
                      (click)="openEditModal(app)"
                      [disabled]="busyAppId === app.id"
                      title="Editar dados e indicadores da aplicação">
                      Editar
                    </button>
                    <button
                      *ngIf="canInactivateApplication"
                      class="action-btn action-danger"
                      (click)="inactivateApp(app)"
                      [disabled]="busyAppId === app.id"
                      title="Inativar aplicação da carteira ativa">
                      {{ busyAppId === app.id && busyAction === 'inactivate' ? 'Inativando...' : 'Inativar' }}
                    </button>
                    <button *ngIf="canRunSimulation" class="action-btn" (click)="simulateApp(app)" [disabled]="busyAppId === app.id" title="Simular alterações">Simular</button>
                    <button *ngIf="canViewReports" class="action-btn" (click)="viewDossier(app)" [disabled]="busyAppId === app.id" title="Ver relatório da decisão">Detalhes</button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="filteredApplications.length === 0">
                <td colspan="8" class="empty-table-cell">
                  Nenhuma aplicação encontrada para os filtros aplicados.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- MODAL ÚNICO DE CADASTRO E EDIÇÃO DE APLICAÇÃO -->
      <div class="modal-backdrop sad-modal-backdrop" [class.closing]="isModalClosing" *ngIf="isFormModalOpen" (click)="onBackdropClick()">
        <div class="modal-dialog sad-modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2>{{ editingAppId ? 'Editar Aplicação' : 'Cadastrar Nova Aplicação' }}</h2>
              <p class="modal-sub">Informe os dados cadastrais e indicadores técnicos utilizados na avaliação de risco.</p>
            </div>
            <button class="modal-close-btn" (click)="closeFormModal()" [disabled]="isSubmitting" aria-label="Fechar">✕</button>
          </div>

          <div class="modal-body">
            <div class="feedback-banner feedback-error" *ngIf="formErrorMessage">
              <span>{{ formErrorMessage }}</span>
            </div>

            <div class="form-grid">
              <div class="form-field">
                <label for="appCode">Código *</label>
                <input
                  id="appCode"
                  type="text"
                  maxlength="30"
                  [(ngModel)]="formModel.code"
                  placeholder="Ex: APP-001"
                  [disabled]="isSubmitting"
                />
              </div>

              <div class="form-field">
                <label for="appName">Nome da Aplicação *</label>
                <input
                  id="appName"
                  type="text"
                  maxlength="150"
                  [(ngModel)]="formModel.name"
                  placeholder="Ex: Portal de Pagamentos"
                  [disabled]="isSubmitting"
                />
              </div>

              <div class="form-field">
                <label for="appCategory">Categoria</label>
                <select id="appCategory" [(ngModel)]="formModel.category" [disabled]="isSubmitting">
                  <option value="">Selecione uma categoria</option>
                  <option *ngIf="legacyCategoryOption" [value]="legacyCategoryOption">{{ legacyCategoryOption }}</option>
                  <option *ngFor="let cat of categoryOptions" [value]="cat">{{ cat }}</option>
                </select>
              </div>

              <div class="form-field">
                <label for="appCriticality">Criticidade do Negócio</label>
                <select id="appCriticality" [(ngModel)]="formModel.businessCriticality" [disabled]="isSubmitting">
                  <option *ngFor="let opt of criticalityOptions" [value]="opt.value">{{ opt.label }}</option>
                </select>
              </div>

              <div class="form-field">
                <label for="appSensitivity">Sensibilidade dos Dados</label>
                <select id="appSensitivity" [(ngModel)]="formModel.dataSensitivity" [disabled]="isSubmitting">
                  <option *ngFor="let opt of sensitivityOptions" [value]="opt.value">{{ opt.label }}</option>
                </select>
              </div>

              <div class="form-field checkbox-field">
                <label class="checkbox-label">
                  <input
                    type="checkbox"
                    [(ngModel)]="formModel.internetExposed"
                    [disabled]="isSubmitting"
                  />
                  <span>Exposta diretamente à Internet</span>
                </label>
              </div>

              <div class="form-field">
                <label for="appCritVulns">Vulnerabilidades Críticas *</label>
                <input
                  id="appCritVulns"
                  type="number"
                  min="0"
                  step="1"
                  [(ngModel)]="formModel.criticalVulnerabilities"
                  (ngModelChange)="onCriticalVulnerabilitiesChange($event)"
                  [disabled]="isSubmitting"
                />
              </div>

              <div class="form-field">
                <label for="appTotVulns">Vulnerabilidades Totais *</label>
                <input
                  id="appTotVulns"
                  type="number"
                  [min]="formModel.criticalVulnerabilities || 0"
                  step="1"
                  [(ngModel)]="formModel.totalVulnerabilities"
                  (ngModelChange)="onTotalVulnerabilitiesChange($event)"
                  [disabled]="isSubmitting"
                />
                <span class="field-error" *ngIf="hasVulnerabilityMismatch">
                  A quantidade total não pode ser inferior às vulnerabilidades críticas ({{ formModel.criticalVulnerabilities }}).
                </span>
              </div>

              <div class="form-field">
                <label for="appIncidents">Histórico de Incidentes *</label>
                <input
                  id="appIncidents"
                  type="number"
                  min="0"
                  step="1"
                  [(ngModel)]="formModel.incidentHistory"
                  [disabled]="isSubmitting"
                />
              </div>

              <div class="form-field">
                <label for="appAuditDays">Dias sem Auditoria Formal *</label>
                <input
                  id="appAuditDays"
                  type="number"
                  min="0"
                  step="1"
                  [(ngModel)]="formModel.daysSinceLastAudit"
                  [disabled]="isSubmitting"
                />
              </div>

              <div class="form-field">
                <label for="appUserCount">Quantidade de Usuários *</label>
                <input
                  id="appUserCount"
                  type="number"
                  min="0"
                  step="1"
                  [(ngModel)]="formModel.userCount"
                  [disabled]="isSubmitting"
                />
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeFormModal()" [disabled]="isSubmitting">Cancelar</button>
            <button
              class="btn"
              [ngClass]="canEvaluateRisk ? 'btn-secondary' : 'btn-primary'"
              (click)="submitForm(false)"
              [disabled]="isSubmitting">
              {{ isSubmitting && submittingMode === 'save' ? 'Salvando...' : 'Salvar Aplicação' }}
            </button>
            <button *ngIf="canEvaluateRisk" class="btn btn-primary" (click)="submitForm(true)" [disabled]="isSubmitting">
              {{ isSubmitting && submittingMode === 'saveAndEvaluate' ? 'Salvando e avaliando...' : 'Salvar e Avaliar Risco' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-container {
      padding: 28px 32px;
      display: flex;
      flex-direction: column;
      gap: 32px;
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

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
    }

    .kpi-card {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      animation: sad-fade-slide-up var(--sad-duration-base) var(--sad-ease-standard) both;
      transition: border-color 180ms ease, transform 180ms var(--sad-ease-standard);

      &:nth-child(2) { animation-delay: 30ms; }
      &:nth-child(3) { animation-delay: 60ms; }
      &:nth-child(4) { animation-delay: 90ms; }

      &:hover {
        border-color: #243048;
        transform: translateY(-1px);
      }

      &.highlight-danger {
        border-color: rgba(239, 68, 68, 0.35);

        &:hover {
          border-color: rgba(239, 68, 68, 0.55);
        }
      }

      .kpi-title {
        font-size: 0.75rem;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .kpi-value {
        font-size: 1.85rem;
        font-weight: 700;
        color: #f8fafc;
        line-height: 1.1;

        &.text-danger { color: #ef4444; }
        &.text-blue { color: #38bdf8; }

        .unit {
          font-size: 0.85rem;
          color: #64748b;
          font-weight: 400;
        }
      }

      .kpi-foot {
        font-size: 0.72rem;
        color: #94a3b8;
      }
    }

    .priority-mini-bar {
      display: flex;
      height: 8px;
      border-radius: 4px;
      overflow: hidden;
      background: #1e293b;
      margin-top: 6px;

      .bar-seg {
        height: 100%;
        transition: width 0.3s;
        &.p1 { background: #ef4444; }
        &.p2 { background: #f97316; }
        &.p3 { background: #eab308; }
        &.p4 { background: #10b981; }
      }
    }

    .priority-legend {
      display: flex;
      justify-content: space-between;
      font-size: 0.7rem;
      color: #94a3b8;
      margin-top: 4px;

      .leg-item {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      .dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        &.p1 { background: #ef4444; }
        &.p2 { background: #f97316; }
        &.p3 { background: #eab308; }
        &.p4 { background: #10b981; }
      }
    }

    .clusters-section {
      display: flex;
      flex-direction: column;
      gap: 12px;

      .section-header {
        display: flex;
        justify-content: space-between;
        align-items: center;

        h2 {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 600;
          color: #f1f5f9;
        }

        .text-link-btn {
          background: transparent;
          border: none;
          color: #38bdf8;
          font-size: 0.75rem;
          cursor: pointer;
          padding: 0;
          &:hover { text-decoration: underline; }
        }
      }
    }

    .compact-clusters-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 14px;
    }

    .cluster-summary-box {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-left-width: 4px;
      border-radius: 6px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      animation: sad-fade-slide-up var(--sad-duration-smooth) var(--sad-ease-standard) both;
      transition: border-color 180ms ease, background-color 180ms ease;

      &:hover {
        border-color: #243048;
        background: #11192a;
      }

      .cluster-top-line {
        display: flex;
        justify-content: space-between;
        align-items: center;

        .cluster-title {
          font-size: 0.85rem;
          font-weight: 600;
        }

        .cluster-count-badge {
          font-size: 0.7rem;
          color: #94a3b8;
          background: #131c2e;
          padding: 2px 6px;
          border-radius: 4px;
        }
      }

      .cluster-brief {
        margin: 0;
        font-size: 0.75rem;
        color: #94a3b8;
        line-height: 1.4;
      }

      .centroids-expanded {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid #1e293b;
        display: flex;
        justify-content: space-between;
        font-size: 0.7rem;
        color: #64748b;
        animation: sad-fade-slide-up 160ms var(--sad-ease-standard) both;

        strong {
          color: #cbd5e1;
        }
      }
    }

    .table-section {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .table-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;

      .toolbar-left {
        display: flex;
        align-items: baseline;
        gap: 8px;

        h2 {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 600;
          color: #f1f5f9;
        }

        .table-count {
          font-size: 0.75rem;
          color: #64748b;
        }
      }

      .toolbar-filters {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;

        .search-field {
          background: #0f1624;
          border: 1px solid #243048;
          color: #f8fafc;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 0.8rem;
          outline: none;
          width: 240px;
          &:focus { border-color: #3b82f6; }
        }

        .filter-dropdown {
          background: #0f1624;
          border: 1px solid #243048;
          color: #cbd5e1;
          padding: 6px 10px;
          border-radius: 6px;
          font-size: 0.8rem;
          outline: none;
        }
      }
    }

    .feedback-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border-radius: 6px;
      font-size: 0.8rem;
      line-height: 1.4;

      &.feedback-success {
        background: rgba(16, 185, 129, 0.12);
        border: 1px solid rgba(16, 185, 129, 0.35);
        color: #6ee7b7;
      }

      &.feedback-warning {
        background: rgba(245, 158, 11, 0.14);
        border: 1px solid rgba(245, 158, 11, 0.4);
        color: #fcd34d;
      }

      &.feedback-error {
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(239, 68, 68, 0.35);
        color: #fca5a5;
      }

      .feedback-close {
        background: transparent;
        border: none;
        color: inherit;
        cursor: pointer;
        font-size: 0.85rem;
        padding: 2px 6px;
      }
    }

    .table-container {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      overflow-x: auto;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.8rem;
      text-align: left;

      th {
        background: #111827;
        color: #64748b;
        padding: 10px 14px;
        font-weight: 600;
        font-size: 0.72rem;
        text-transform: uppercase;
        border-bottom: 1px solid #1e293b;
        white-space: nowrap;
      }

      td {
        padding: 12px 14px;
        border-bottom: 1px solid #131c2e;
        color: #cbd5e1;
        vertical-align: middle;
      }

      tbody tr {
        transition: background 0.1s ease;
        &:hover { background: #131c2e; }
        &.row-crit { background: rgba(239, 68, 68, 0.03); }
      }
    }

    .pos-num {
      font-weight: 600;
      color: #64748b;
    }

    .app-info {
      display: flex;
      flex-direction: column;

      .app-title {
        font-weight: 600;
        color: #f8fafc;
      }

      .app-sub {
        font-size: 0.7rem;
        color: #64748b;
      }
    }

    .badge-exp {
      font-size: 0.7rem;
      padding: 2px 6px;
      border-radius: 4px;
      background: #1e293b;
      color: #94a3b8;

      &.web {
        background: rgba(239, 68, 68, 0.12);
        color: #f87171;
      }
    }

    .text-crit {
      font-size: 0.75rem;
      color: #cbd5e1;
    }

    .vuln-count {
      font-weight: 700;
      color: #94a3b8;

      &.has-crit {
        color: #ef4444;
      }
    }

    .vuln-total {
      font-size: 0.7rem;
      color: #64748b;
    }

    .rpi-score-val {
      font-weight: 700;
      color: #f8fafc;
    }

    .table-actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 6px;

      .action-btn {
        background: #131c2e;
        border: 1px solid #243048;
        color: #cbd5e1;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 0.72rem;
        cursor: pointer;
        transition: all 0.15s ease;

        &:hover:not(:disabled) {
          background: #1e293b;
          color: white;
          border-color: #3b82f6;
        }

        &:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        &.action-eval {
          border-color: rgba(59, 130, 246, 0.45);
          color: #93c5fd;

          &:hover:not(:disabled) {
            background: rgba(37, 99, 235, 0.25);
            color: #ffffff;
          }
        }

        &.action-danger:hover:not(:disabled) {
          border-color: rgba(239, 68, 68, 0.55);
          color: #fca5a5;
          background: rgba(239, 68, 68, 0.12);
        }
      }
    }

    .empty-table-cell {
      text-align: center;
      padding: 24px 14px;
      color: #64748b;
      font-size: 0.8rem;
    }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 23, 0.78);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      z-index: 1200;
    }

    .modal-dialog {
      width: 100%;
      max-width: 720px;
      max-height: 90vh;
      overflow-y: auto;
      background: #0f1624;
      border: 1px solid #243048;
      border-radius: 10px;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding: 18px 22px;
      border-bottom: 1px solid #1e293b;

      h2 {
        margin: 0;
        font-size: 1.1rem;
        color: #f8fafc;
      }

      .modal-sub {
        margin: 4px 0 0;
        font-size: 0.78rem;
        color: #94a3b8;
      }

      .modal-close-btn {
        background: transparent;
        border: 1px solid #243048;
        color: #94a3b8;
        border-radius: 6px;
        padding: 4px 9px;
        cursor: pointer;

        &:hover:not(:disabled) {
          color: #f8fafc;
          border-color: #3b82f6;
        }
      }
    }

    .modal-body {
      padding: 18px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
    }

    .form-field {
      display: flex;
      flex-direction: column;
      gap: 5px;

      label {
        font-size: 0.75rem;
        font-weight: 600;
        color: #94a3b8;
      }

      input[type="text"],
      input[type="number"],
      select {
        background: #131c2e;
        border: 1px solid #243048;
        color: #f8fafc;
        padding: 8px 10px;
        border-radius: 6px;
        font-size: 0.82rem;
        outline: none;

        &:focus {
          border-color: #3b82f6;
        }
      }

      &.checkbox-field {
        justify-content: flex-end;
        padding-bottom: 6px;
      }

      .checkbox-label {
        display: flex;
        align-items: center;
        gap: 8px;
        color: #cbd5e1;
        cursor: pointer;
        font-size: 0.8rem;
      }

      .field-error {
        font-size: 0.72rem;
        color: #fca5a5;
        line-height: 1.3;
      }
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 10px;
      padding: 16px 22px;
      border-top: 1px solid #1e293b;
    }
  `]
})
export class DashboardComponent implements OnInit {
  private appDataService = inject(ApplicationDataService);
  private permissionService = inject(PermissionService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  applications: ApplicationRisk[] = [];
  summary$ = this.appDataService.summary$;
  clusterProfiles$ = this.appDataService.clusterProfiles$;

  searchQuery = '';
  selectedPriorityFilter = 'ALL';
  showCentroids = false;

  isFormModalOpen = false;
  isModalClosing = false;
  private modalCloseTimer: ReturnType<typeof setTimeout> | null = null;
  editingAppId: string | null = null;
  formModel: ApplicationRequest = this.createEmptyForm();
  formErrorMessage = '';
  isSubmitting = false;
  submittingMode: 'save' | 'saveAndEvaluate' | null = null;

  busyAppId: string | null = null;
  busyAction: 'evaluate' | 'inactivate' | null = null;
  feedbackMessage = '';
  feedbackType: 'success' | 'warning' | 'error' = 'success';

  readonly criticalityOptions: { value: BusinessCriticality; label: string }[] = [
    { value: 'BAIXA', label: 'Baixa' },
    { value: 'MEDIA', label: 'Média' },
    { value: 'ALTA', label: 'Alta' },
    { value: 'VITAL', label: 'Vital' }
  ];

  readonly sensitivityOptions: { value: DataSensitivity; label: string }[] = [
    { value: 'PUBLICO', label: 'Público' },
    { value: 'INTERNO', label: 'Interno' },
    { value: 'CONFIDENCIAL', label: 'Confidencial' },
    { value: 'RESTRITO_LGPD', label: 'Restrito (LGPD)' }
  ];

  readonly categoryOptions: string[] = [
    'Gestão Corporativa',
    'Operações e Negócio',
    'Dados e Banco de Dados',
    'Infraestrutura e Serviços de TI',
    'Comunicação e Colaboração',
    'Segurança da Informação',
    'Atendimento e Relacionamento',
    'Desenvolvimento e Integração',
    'Outros'
  ];

  legacyCategoryOption: string | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.clearModalCloseTimer());

    this.appDataService.applications$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(apps => {
        this.applications = apps;
      });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        if (params.get('accessDenied') === 'true') {
          this.setFeedback(
            'warning',
            'Seu perfil de acesso não possui permissão para acessar a funcionalidade solicitada.'
          );
        }
      });
  }

  get canCreateApplication(): boolean {
    return this.permissionService.canCreateApplication();
  }

  get canEditApplication(): boolean {
    return this.permissionService.canEditApplication();
  }

  get canInactivateApplication(): boolean {
    return this.permissionService.canInactivateApplication();
  }

  get canEvaluateRisk(): boolean {
    return this.permissionService.canEvaluateRisk();
  }

  get canRunSimulation(): boolean {
    return this.permissionService.canRunSimulation();
  }

  get canViewReports(): boolean {
    return this.permissionService.canViewReports();
  }

  get filteredApplications(): ApplicationRisk[] {
    const query = this.searchQuery.trim().toLowerCase();

    return this.applications.filter(app => {
      const matchSearch = query === '' ||
        app.name.toLowerCase().includes(query) ||
        app.code.toLowerCase().includes(query) ||
        app.category.toLowerCase().includes(query);

      let matchPriority = true;
      if (this.selectedPriorityFilter === 'UNASSESSED') {
        matchPriority = app.priorityLevel === null;
      } else if (this.selectedPriorityFilter !== 'ALL') {
        matchPriority = app.priorityLevel != null && app.priorityLevel === this.selectedPriorityFilter;
      }

      return matchSearch && matchPriority;
    });
  }

  toggleCentroids(): void {
    this.showCentroids = !this.showCentroids;
  }

  openCreateModal(): void {
    if (!this.canCreateApplication) return;
    this.clearModalCloseTimer();
    this.isModalClosing = false;
    this.clearFeedback();
    this.editingAppId = null;
    this.legacyCategoryOption = null;
    this.formErrorMessage = '';
    this.formModel = this.createEmptyForm();
    this.isFormModalOpen = true;
  }

  openEditModal(app: ApplicationRisk): void {
    if (!this.canEditApplication) return;
    this.clearModalCloseTimer();
    this.isModalClosing = false;
    this.clearFeedback();
    this.editingAppId = app.id;
    const currentCategory = (app.category ?? '').trim();
    this.legacyCategoryOption = currentCategory && !this.categoryOptions.includes(currentCategory)
      ? currentCategory
      : null;
    this.formErrorMessage = '';
    this.formModel = {
      code: app.code,
      name: app.name,
      category: currentCategory,
      businessCriticality: app.businessCriticality ?? 'MEDIA',
      dataSensitivity: app.dataSensitivity ?? 'INTERNO',
      internetExposed: app.internetExposed,
      criticalVulnerabilities: app.criticalVulnerabilities,
      totalVulnerabilities: app.totalVulnerabilities,
      incidentHistory: app.incidentHistory,
      daysSinceLastAudit: app.daysSinceLastAudit,
      userCount: app.userCount
    };
    this.isFormModalOpen = true;
  }

  onBackdropClick(): void {
    if (!this.isSubmitting && !this.isModalClosing) {
      this.closeFormModal();
    }
  }

  closeFormModal(): void {
    if (this.isSubmitting || !this.isFormModalOpen || this.isModalClosing) return;

    if (this.prefersReducedMotion()) {
      this.finishCloseFormModal();
      return;
    }

    this.isModalClosing = true;
    this.clearModalCloseTimer();
    this.modalCloseTimer = setTimeout(() => {
      this.finishCloseFormModal();
    }, 150);
  }

  private finishCloseFormModal(): void {
    this.clearModalCloseTimer();
    this.isModalClosing = false;
    this.isFormModalOpen = false;
    this.editingAppId = null;
    this.legacyCategoryOption = null;
    this.formErrorMessage = '';
  }

  private clearModalCloseTimer(): void {
    if (this.modalCloseTimer !== null) {
      clearTimeout(this.modalCloseTimer);
      this.modalCloseTimer = null;
    }
  }

  private prefersReducedMotion(): boolean {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  submitForm(evaluateAfterSave: boolean): void {
    const isEditing = this.editingAppId !== null;
    if ((isEditing && !this.canEditApplication) || (!isEditing && !this.canCreateApplication)) {
      return;
    }

    const shouldEvaluate = evaluateAfterSave && this.canEvaluateRisk;

    const validationError = this.validateForm();
    if (validationError) {
      this.formErrorMessage = validationError;
      return;
    }

    this.formErrorMessage = '';
    this.clearFeedback();
    this.isSubmitting = true;
    this.submittingMode = shouldEvaluate ? 'saveAndEvaluate' : 'save';

    const wasEditing = isEditing;
    const targetAppId = this.editingAppId;
    const payload = this.buildPayload();

    const save$ = targetAppId
      ? this.appDataService.saveApplication(targetAppId, payload, !shouldEvaluate)
      : this.appDataService.createApplication(payload, !shouldEvaluate);

    save$.subscribe({
      next: savedApp => {
        if (!shouldEvaluate) {
          this.isSubmitting = false;
          this.submittingMode = null;
          this.isFormModalOpen = false;
          this.editingAppId = null;
          this.setFeedback(
            'success',
            `Aplicação "${savedApp.name}" (${savedApp.code}) ${wasEditing ? 'atualizada' : 'cadastrada'} com sucesso.`
          );
          return;
        }

        this.appDataService.evaluateOfficialApplication(savedApp.id).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.submittingMode = null;
            this.isFormModalOpen = false;
            this.editingAppId = null;
            this.router.navigate(['/reports'], { queryParams: { id: savedApp.id } });
          },
          error: evalErr => {
            const evalMsg = this.extractApiError(evalErr, 'Não foi possível concluir a avaliação oficial.');
            this.isSubmitting = false;
            this.submittingMode = null;
            this.isFormModalOpen = false;
            this.editingAppId = null;
            this.appDataService.reloadPortfolio().subscribe({
              error: reloadErr => console.error('Falha ao recarregar carteira após erro na avaliação', reloadErr)
            });
            this.setFeedback(
              'warning',
              `A aplicação "${savedApp.name}" (${savedApp.code}) foi ${wasEditing ? 'atualizada' : 'cadastrada'} com sucesso, mas a avaliação falhou (${evalMsg}). O cadastro foi preservado; tente novamente apenas a avaliação pelo botão "${wasEditing ? 'Reavaliar' : 'Avaliar'}" na tabela.`
            );
          }
        });
      },
      error: saveErr => {
        this.isSubmitting = false;
        this.submittingMode = null;
        this.formErrorMessage = this.extractApiError(saveErr, 'Não foi possível salvar a aplicação.');
      }
    });
  }

  evaluateApp(app: ApplicationRisk): void {
    if (!this.canEvaluateRisk || this.busyAppId) return;
    this.clearFeedback();
    this.busyAppId = app.id;
    this.busyAction = 'evaluate';

    this.appDataService.evaluateOfficialApplication(app.id).subscribe({
      next: () => {
        this.busyAppId = null;
        this.busyAction = null;
        this.router.navigate(['/reports'], { queryParams: { id: app.id } });
      },
      error: err => {
        this.busyAppId = null;
        this.busyAction = null;
        this.setFeedback(
          'error',
          `Falha ao avaliar "${app.name}": ${this.extractApiError(err, 'Erro inesperado ao executar avaliação oficial.')}`
        );
      }
    });
  }

  inactivateApp(app: ApplicationRisk): void {
    if (!this.canInactivateApplication || this.busyAppId) return;
    if (!confirm(`Deseja realmente inativar a aplicação "${app.name}" (${app.code})?`)) {
      return;
    }

    this.clearFeedback();
    this.busyAppId = app.id;
    this.busyAction = 'inactivate';

    this.appDataService.inactivateApplication(app.id).subscribe({
      next: () => {
        this.busyAppId = null;
        this.busyAction = null;
        this.setFeedback('success', `Aplicação "${app.name}" (${app.code}) inativada com sucesso.`);
      },
      error: err => {
        this.busyAppId = null;
        this.busyAction = null;
        this.setFeedback(
          'error',
          `Falha ao inativar "${app.name}": ${this.extractApiError(err, 'Erro inesperado ao inativar aplicação.')}`
        );
      }
    });
  }

  get hasVulnerabilityMismatch(): boolean {
    const crit = Number(this.formModel.criticalVulnerabilities);
    const total = Number(this.formModel.totalVulnerabilities);
    if (
      this.formModel.criticalVulnerabilities === null ||
      this.formModel.totalVulnerabilities === null ||
      Number.isNaN(crit) ||
      Number.isNaN(total)
    ) {
      return false;
    }
    return total < crit;
  }

  onCriticalVulnerabilitiesChange(newValue: number): void {
    const crit = Number(newValue);
    const total = Number(this.formModel.totalVulnerabilities);
    if (!Number.isNaN(crit) && Number.isInteger(crit) && crit >= 0 && (Number.isNaN(total) || total < crit)) {
      this.formModel.totalVulnerabilities = crit;
    }
    if (!this.hasVulnerabilityMismatch && this.formErrorMessage.includes('vulnerabilidades críticas')) {
      this.formErrorMessage = '';
    }
  }

  onTotalVulnerabilitiesChange(newValue: number): void {
    const total = Number(newValue);
    const crit = Number(this.formModel.criticalVulnerabilities);
    if (!Number.isNaN(total) && !Number.isNaN(crit) && total < crit) {
      this.formErrorMessage = 'A quantidade de vulnerabilidades totais não pode ser inferior à quantidade de vulnerabilidades críticas.';
    } else if (this.formErrorMessage.includes('vulnerabilidades críticas')) {
      this.formErrorMessage = '';
    }
  }

  clearFeedback(): void {
    this.feedbackMessage = '';
  }

  private setFeedback(type: 'success' | 'warning' | 'error', message: string): void {
    this.feedbackType = type;
    this.feedbackMessage = message;
  }

  private createEmptyForm(): ApplicationRequest {
    return {
      code: '',
      name: '',
      category: '',
      businessCriticality: 'MEDIA',
      dataSensitivity: 'INTERNO',
      internetExposed: false,
      criticalVulnerabilities: 0,
      totalVulnerabilities: 0,
      incidentHistory: 0,
      daysSinceLastAudit: 0,
      userCount: 0
    };
  }

  private buildPayload(): ApplicationRequest {
    const trimmedCategory = (this.formModel.category ?? '').trim();
    return {
      code: (this.formModel.code ?? '').trim(),
      name: (this.formModel.name ?? '').trim(),
      category: trimmedCategory.length > 0 ? trimmedCategory : null,
      businessCriticality: this.formModel.businessCriticality ?? 'MEDIA',
      dataSensitivity: this.formModel.dataSensitivity ?? 'INTERNO',
      internetExposed: Boolean(this.formModel.internetExposed),
      criticalVulnerabilities: Number(this.formModel.criticalVulnerabilities),
      totalVulnerabilities: Number(this.formModel.totalVulnerabilities),
      incidentHistory: Number(this.formModel.incidentHistory),
      daysSinceLastAudit: Number(this.formModel.daysSinceLastAudit),
      userCount: Number(this.formModel.userCount)
    };
  }

  private validateForm(): string | null {
    const code = (this.formModel.code ?? '').trim();
    const name = (this.formModel.name ?? '').trim();
    const category = (this.formModel.category ?? '').trim();

    if (!code) {
      return 'O código da aplicação é obrigatório.';
    }
    if (code.length > 30) {
      return 'O código deve ter no máximo 30 caracteres.';
    }
    if (!name) {
      return 'O nome da aplicação é obrigatório.';
    }
    if (name.length > 150) {
      return 'O nome deve ter no máximo 150 caracteres.';
    }
    if (category.length > 100) {
      return 'A categoria deve ter no máximo 100 caracteres.';
    }

    const numericChecks: { value: unknown; label: string }[] = [
      { value: this.formModel.criticalVulnerabilities, label: 'Vulnerabilidades Críticas' },
      { value: this.formModel.totalVulnerabilities, label: 'Vulnerabilidades Totais' },
      { value: this.formModel.incidentHistory, label: 'Histórico de Incidentes' },
      { value: this.formModel.daysSinceLastAudit, label: 'Dias sem Auditoria Formal' },
      { value: this.formModel.userCount, label: 'Quantidade de Usuários' }
    ];

    for (const item of numericChecks) {
      if (item.value === null || item.value === undefined || item.value === '') {
        return `O campo "${item.label}" é obrigatório.`;
      }
      const parsed = Number(item.value);
      if (Number.isNaN(parsed) || !Number.isInteger(parsed) || parsed < 0) {
        return `O campo "${item.label}" deve ser um número inteiro maior ou igual a zero.`;
      }
    }

    if (Number(this.formModel.criticalVulnerabilities) > Number(this.formModel.totalVulnerabilities)) {
      return 'A quantidade de vulnerabilidades críticas não pode ser superior à quantidade total de vulnerabilidades.';
    }

    return null;
  }

  private extractApiError(err: any, fallback: string): string {
    if (err?.status === 403) {
      return 'Seu perfil não possui permissão para executar esta ação.';
    }
    const details = err?.error?.details;
    if (Array.isArray(details) && details.length > 0) {
      return details.join(' • ');
    }
    if (typeof err?.error?.message === 'string' && err.error.message.trim().length > 0) {
      return err.error.message;
    }
    return fallback;
  }

  goToSimulation(): void {
    if (!this.canRunSimulation) return;
    this.router.navigate(['/simulation']);
  }

  goToReports(): void {
    if (!this.canViewReports) return;
    this.router.navigate(['/reports']);
  }

  simulateApp(app: ApplicationRisk): void {
    if (!this.canRunSimulation) return;
    this.router.navigate(['/simulation'], { queryParams: { id: app.id } });
  }

  viewDossier(app: ApplicationRisk): void {
    if (!this.canViewReports) return;
    this.router.navigate(['/reports'], { queryParams: { id: app.id } });
  }
}
