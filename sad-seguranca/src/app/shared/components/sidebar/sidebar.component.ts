import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ApplicationDataService } from '../../../core/services/application-data.service';
import { PermissionService } from '../../../core/services/permission.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <aside class="sidebar">
      <div class="sidebar-label">MENU</div>

      <nav class="sidebar-nav">
        <!-- 1. Dashboard -->
        <a *ngIf="canViewDashboard$ | async" routerLink="/dashboard" routerLinkActive="active" class="nav-item">
          <div class="nav-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="9"></rect>
              <rect x="14" y="3" width="7" height="5"></rect>
              <rect x="14" y="12" width="7" height="9"></rect>
              <rect x="3" y="16" width="7" height="5"></rect>
            </svg>
          </div>
          <span class="nav-label">Dashboard Principal</span>
        </a>

        <!-- 2. Simulação -->
        <a *ngIf="canRunSimulation$ | async" routerLink="/simulation" routerLinkActive="active" class="nav-item">
          <div class="nav-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="4" y1="21" x2="4" y2="14"></line>
              <line x1="4" y1="10" x2="4" y2="3"></line>
              <line x1="12" y1="21" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12" y2="3"></line>
              <line x1="20" y1="21" x2="20" y2="16"></line>
              <line x1="20" y1="12" x2="20" y2="3"></line>
              <line x1="1" y1="14" x2="7" y2="14"></line>
              <line x1="9" y1="8" x2="15" y2="8"></line>
              <line x1="17" y1="16" x2="23" y2="16"></line>
            </svg>
          </div>
          <span class="nav-label">Módulo de Simulação</span>
        </a>

        <!-- 3. Relatórios -->
        <a *ngIf="canViewReports$ | async" routerLink="/reports" routerLinkActive="active" class="nav-item">
          <div class="nav-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
            </svg>
          </div>
          <span class="nav-label">Relatórios e Decisão</span>
        </a>

        <!-- 4. Gerenciar Usuários (CISO) -->
        <a *ngIf="canManageUsers$ | async" routerLink="/users" routerLinkActive="active" class="nav-item">
          <div class="nav-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
          </div>
          <span class="nav-label">Gerenciar Usuários</span>
        </a>
      </nav>

      <!-- Resumo da Carteira -->
      <div class="sidebar-footer" *ngIf="summary$ | async as summary">
        <div class="portfolio-summary-card sad-fade-in">
          <div class="summary-top">
            <span class="summary-title">CARTEIRA ATIVA</span>
            <span class="summary-badge">{{ summary.totalApplications }} apps</span>
          </div>
          
          <div class="summary-metrics">
            <div class="metric-row">
              <span class="m-label">Críticas (P1):</span>
              <span class="m-val p1-val">{{ summary.priorityDistribution.P1 }}</span>
            </div>
            <div class="metric-row">
              <span class="m-label">Risco Médio:</span>
              <span class="m-val">{{ summary.rpiMean }} pts</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  `,
  styles: [`
    .sidebar {
      width: 240px;
      background: #090d16;
      border-right: 1px solid rgba(212, 175, 55, 0.16);
      display: flex;
      flex-direction: column;
      height: calc(100vh - 60px);
      position: sticky;
      top: 60px;
      padding: 24px 14px 16px;
      flex-shrink: 0;
    }

    .sidebar-label {
      font-size: 0.65rem;
      font-weight: 700;
      color: #475569;
      letter-spacing: 0.08em;
      padding: 0 10px 10px;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }

    .nav-item {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 9px 12px;
      border-radius: 8px;
      color: #94a3b8;
      text-decoration: none;
      border: 1px solid transparent;
      transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease, transform 160ms var(--sad-ease-standard);
      font-size: 0.85rem;
      font-weight: 500;

      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 7px;
        bottom: 7px;
        width: 3px;
        border-radius: 0 3px 3px 0;
        background: linear-gradient(180deg, #e6c86e, #b88a28);
        opacity: 0;
        transform: scaleY(0.5);
        transition: opacity 180ms var(--sad-ease-standard), transform 180ms var(--sad-ease-standard);
      }

      &:hover:not(.active) {
        background: #131c2e;
        color: #f1f5f9;
        transform: translateX(2px);
      }

      &.active {
        background: rgba(212, 175, 55, 0.08);
        color: #e6c86e;
        border-color: rgba(212, 175, 55, 0.26);

        &::before {
          opacity: 1;
          transform: scaleY(1);
        }

        .nav-icon {
          color: #e6c86e;
        }

        .nav-label {
          color: #ffffff;
          font-weight: 600;
        }
      }
    }

    .nav-icon {
      color: #64748b;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color 160ms ease, transform 160ms var(--sad-ease-standard);
    }

    .sidebar-footer {
      margin-top: auto;
      padding-top: 14px;
      border-top: 1px solid rgba(212, 175, 55, 0.14);
    }

    .portfolio-summary-card {
      background: #101624;
      border: 1px solid rgba(212, 175, 55, 0.18);
      border-radius: 8px;
      padding: 12px;
    }

    .summary-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;

      .summary-title {
        font-size: 0.65rem;
        font-weight: 700;
        color: #64748b;
        letter-spacing: 0.05em;
      }

      .summary-badge {
        font-size: 0.7rem;
        color: #38bdf8;
        font-weight: 600;
      }
    }

    .summary-metrics {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .metric-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.72rem;

      .m-label {
        color: #94a3b8;
      }

      .m-val {
        font-weight: 600;
        color: #f1f5f9;

        &.p1-val {
          color: #ef4444;
        }
      }
    }

    @media (max-width: 820px) {
      .sidebar {
        display: none;
      }
    }
  `]
})
export class SidebarComponent {
  private appDataService = inject(ApplicationDataService);
  private permissionService = inject(PermissionService);

  summary$ = this.appDataService.summary$;
  canViewDashboard$ = this.permissionService.can$('DASHBOARD_VIEW');
  canRunSimulation$ = this.permissionService.can$('SIMULATIONS_EXECUTE');
  canViewReports$ = this.permissionService.can$('REPORTS_VIEW');
  canManageUsers$ = this.permissionService.can$('USERS_MANAGE');
}
