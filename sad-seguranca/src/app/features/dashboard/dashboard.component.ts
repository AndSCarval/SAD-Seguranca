import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { ApplicationRisk } from '../../core/models/application-risk.model';
import { PriorityBadgeComponent } from '../../shared/components/priority-badge/priority-badge.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, PriorityBadgeComponent],
  template: `
    <div class="dashboard-container">
      <!-- Cabeçalho -->
      <div class="page-header">
        <div class="header-text">
          <h1>Dashboard Principal</h1>
          <p class="header-sub">Visão consolidada da carteira e priorização de aplicações corporativas.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" (click)="goToSimulation()">Simulação What-If</button>
          <button class="btn btn-primary" (click)="goToReports()">Relatórios e Decisão</button>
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
                placeholder="Buscar por nome ou categoria..."
                class="search-field"
              />
            </div>

            <select [(ngModel)]="selectedPriorityFilter" class="filter-dropdown">
              <option value="ALL">Todas as Prioridades</option>
              <option value="P1">P1 - Crítica</option>
              <option value="P2">P2 - Alta</option>
              <option value="P3">P3 - Média</option>
              <option value="P4">P4 - Baixa</option>
            </select>
          </div>
        </div>

        <div class="table-container">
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
                    <span class="app-sub">{{ app.category }}</span>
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
                    <button class="action-btn" (click)="simulateApp(app)" title="Simular alterações">Simular</button>
                    <button class="action-btn" (click)="viewDossier(app)" title="Ver relatório da decisão">Detalhes</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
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

      &.highlight-danger {
        border-color: rgba(239, 68, 68, 0.35);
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
        gap: 10px;

        .search-field {
          background: #0f1624;
          border: 1px solid #243048;
          color: #f8fafc;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 0.8rem;
          outline: none;
          width: 220px;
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

        &:hover {
          background: #1e293b;
          color: white;
          border-color: #3b82f6;
        }
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private appDataService = inject(ApplicationDataService);
  private router = inject(Router);

  applications: ApplicationRisk[] = [];
  summary$ = this.appDataService.summary$;
  clusterProfiles$ = this.appDataService.clusterProfiles$;

  searchQuery = '';
  selectedPriorityFilter = 'ALL';
  showCentroids = false;

  ngOnInit(): void {
    this.appDataService.applications$.subscribe(apps => {
      this.applications = apps;
    });
  }

  get filteredApplications(): ApplicationRisk[] {
    return this.applications.filter(app => {
      const matchSearch = this.searchQuery === '' ||
        app.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        app.category.toLowerCase().includes(this.searchQuery.toLowerCase());

      const matchPriority = this.selectedPriorityFilter === 'ALL' ||
        (app.priorityLevel != null && app.priorityLevel === this.selectedPriorityFilter);

      return matchSearch && matchPriority;
    });
  }

  toggleCentroids(): void {
    this.showCentroids = !this.showCentroids;
  }

  goToSimulation(): void {
    this.router.navigate(['/simulation']);
  }

  goToReports(): void {
    this.router.navigate(['/reports']);
  }

  simulateApp(app: ApplicationRisk): void {
    this.router.navigate(['/simulation'], { queryParams: { id: app.id } });
  }

  viewDossier(app: ApplicationRisk): void {
    this.router.navigate(['/reports'], { queryParams: { id: app.id } });
  }
}
