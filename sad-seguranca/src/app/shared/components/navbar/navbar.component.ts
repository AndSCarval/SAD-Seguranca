import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ApplicationDataService } from '../../../core/services/application-data.service';
import { UserProfile } from '../../../core/models/user-session.model';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="navbar">
      <div class="navbar-left">
        <div class="brand-logo">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
        </div>
        <div class="brand-text">
          <span class="brand-title"><span class="brand-accent">Aegis</span></span>
          <span class="brand-subtitle">Priorização de Riscos de Segurança</span>
        </div>
      </div>

      <div class="navbar-center">
        <div class="system-status">
          <span class="status-dot"></span>
          <span class="status-label">Sistema Operacional</span>
        </div>
      </div>

      <div class="navbar-right">
        <!-- Botão Restaurar Padrões -->
        <button class="nav-btn reset-btn" (click)="resetPortfolio()" title="Restaurar valores padrão da carteira">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
            <path d="M3 3v5h5"></path>
          </svg>
          <span>Restaurar Base</span>
        </button>

        <!-- Informações do Usuário -->
        <div class="user-pill" *ngIf="user$ | async as user">
          <div class="avatar">{{ user.avatarInitials }}</div>
          <div class="user-info">
            <span class="user-name">{{ user.name }}</span>
            <span class="user-role">{{ user.roleTitle }}</span>
          </div>
          <button class="logout-btn" (click)="logout()" title="Encerrar Sessão">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </button>
        </div>
      </div>
    </header>
  `,
  styles: [`
    .navbar {
      height: 60px;
      background: #090d16;
      border-bottom: 1px solid rgba(212, 175, 55, 0.22);
      box-shadow: 0 1px 14px rgba(212, 175, 55, 0.05);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      position: sticky;
      top: 0;
      z-index: 1000;
    }

    .navbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .brand-logo {
      background: linear-gradient(135deg, rgba(212, 175, 55, 0.2), rgba(37, 99, 235, 0.25));
      border: 1px solid rgba(212, 175, 55, 0.45);
      color: #e6c86e;
      width: 36px;
      height: 36px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 14px rgba(212, 175, 55, 0.12);
    }

    .brand-text {
      display: flex;
      flex-direction: column;
    }

    .brand-title {
      font-size: 1.1rem;
      font-weight: 700;
      color: #f1f5f9;
      letter-spacing: -0.01em;

      .brand-accent {
        color: #e6c86e;
        letter-spacing: 0.04em;
      }
    }

    .brand-subtitle {
      font-size: 0.72rem;
      color: #64748b;
    }

    .navbar-center {
      display: flex;
      align-items: center;
    }

    .system-status {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid #1e293b;
      padding: 5px 12px;
      border-radius: 16px;
      font-size: 0.75rem;
      color: #94a3b8;
    }

    .status-dot {
      width: 7px;
      height: 7px;
      background: #10b981;
      border-radius: 50%;
    }

    .navbar-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .nav-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #131c2e;
      border: 1px solid #243048;
      color: #94a3b8;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.78rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover {
        background: #1e293b;
        color: #f1f5f9;
        border-color: #334155;
      }
    }

    .user-pill {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #131c2e;
      padding: 3px 10px 3px 4px;
      border-radius: 20px;
      border: 1px solid rgba(212, 175, 55, 0.2);
    }

    .avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #4f46e5;
      color: white;
      font-weight: 600;
      font-size: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .user-info {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }

    .user-name {
      font-size: 0.78rem;
      font-weight: 600;
      color: #f1f5f9;
    }

    .user-role {
      font-size: 0.65rem;
      color: #64748b;
    }

    .logout-btn {
      background: transparent;
      border: none;
      color: #64748b;
      cursor: pointer;
      padding: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      transition: color 0.15s;

      &:hover {
        color: #ef4444;
      }
    }

    @media (max-width: 768px) {
      .navbar-center {
        display: none;
      }
    }
  `]
})
export class NavbarComponent {
  readonly user$: Observable<UserProfile | null>;

  constructor(
    private authService: AuthService,
    private appDataService: ApplicationDataService
  ) {
    this.user$ = this.authService.session$.pipe(
      map(session => session?.user ?? null)
    );
  }

  logout(): void {
    this.authService.logout();
  }

  resetPortfolio(): void {
    if (confirm('Deseja restaurar a carteira para os dados padrão?')) {
      this.appDataService.resetToDefaults();
    }
  }
}
