import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="login-wrapper">
      <div class="login-card sad-fade-slide-up">
        <!-- Cabeçalho Institucional -->
        <div class="brand-header">
          <div class="brand-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
          </div>
          <h1>Aegis</h1>
          <p class="subtitle">Sistema de Apoio à Decisão para Priorização de Riscos</p>
        </div>

        <!-- Confirmação de Cadastro -->
        <div class="alert-message success-message" *ngIf="successMessage">
          {{ successMessage }}
        </div>

        <!-- Aviso de Sessão Expirada -->
        <div class="alert-message session-warning" *ngIf="sessionMessage">
          {{ sessionMessage }}
        </div>

        <!-- Mensagem de Validação / Erro -->
        <div class="alert-message" *ngIf="errorMessage">
          {{ errorMessage }}
        </div>

        <!-- Formulário de Autenticação -->
        <form (ngSubmit)="onLogin()" class="login-form">
          <div class="form-group">
            <label for="email">E-mail Corporativo</label>
            <input
              type="email"
              id="email"
              name="email"
              [(ngModel)]="email"
              [disabled]="isLoading"
              required
              autocomplete="email"
              placeholder="seu.email@organizacao.com.br"
              class="form-input"
            />
          </div>

          <div class="form-group">
            <label for="password">Senha</label>
            <input
              type="password"
              id="password"
              name="password"
              [(ngModel)]="password"
              [disabled]="isLoading"
              required
              autocomplete="current-password"
              placeholder="••••••••••••"
              class="form-input"
            />
          </div>

          <button type="submit" class="submit-btn" [disabled]="isLoading">
            <span>{{ isLoading ? 'Autenticando...' : 'Acessar Plataforma' }}</span>
            <svg *ngIf="!isLoading" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </form>

        <div class="card-footer">
          <p class="auth-switch">
            Não tem uma conta?
            <a routerLink="/register" class="auth-link">Cadastre-se</a>
          </p>
          <span class="footer-note">Ambiente Seguro • Aegis</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-wrapper {
      position: relative;
      overflow: hidden;
      min-height: 100vh;
      background-color: #090d16;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;

      &::before {
        content: '';
        position: absolute;
        inset: 0;
        background-image: url('/images/aegis-shield-bg.png');
        background-position: center;
        background-size: cover;
        background-repeat: no-repeat;
        opacity: 0.28;
        filter: saturate(0.85) contrast(1.04);
        pointer-events: none;
      }

      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(
          circle at center,
          rgba(9, 13, 22, 0.28) 0%,
          rgba(9, 13, 22, 0.78) 68%,
          rgba(9, 13, 22, 0.94) 100%
        );
        box-shadow:
          inset 0 0 0 1px rgba(212, 175, 55, 0.2),
          inset 0 0 56px rgba(212, 175, 55, 0.06);
        pointer-events: none;
      }
    }

    .login-card {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 440px;
      background: rgba(15, 22, 36, 0.86);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(212, 175, 55, 0.28);
      border-radius: 12px;
      padding: 36px 32px;
      box-shadow:
        0 16px 40px rgba(0, 0, 0, 0.62),
        0 0 24px rgba(212, 175, 55, 0.06);
    }

    .brand-header {
      text-align: center;
      margin-bottom: 28px;

      .brand-icon {
        width: 48px;
        height: 48px;
        background: linear-gradient(135deg, rgba(212, 175, 55, 0.2), rgba(37, 99, 235, 0.25));
        border: 1px solid rgba(212, 175, 55, 0.45);
        color: #e6c86e;
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 14px;
        box-shadow: 0 0 16px rgba(212, 175, 55, 0.14);
      }

      h1 {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: 0.02em;
      }

      .subtitle {
        margin: 6px 0 0;
        color: #94a3b8;
        font-size: 0.85rem;
      }
    }

    .alert-message {
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #f87171;
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 0.8rem;
      margin-bottom: 18px;

      &.session-warning {
        background: rgba(245, 158, 11, 0.12);
        border-color: rgba(245, 158, 11, 0.35);
        color: #fbbf24;
      }

      &.success-message {
        background: rgba(16, 185, 129, 0.12);
        border-color: rgba(16, 185, 129, 0.35);
        color: #34d399;
      }
    }

    .login-form {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;

      label {
        font-size: 0.8rem;
        font-weight: 500;
        color: #cbd5e1;
      }

      .form-input {
        background: #090d16;
        border: 1px solid #243048;
        border-radius: 6px;
        padding: 10px 12px;
        color: #f8fafc;
        font-size: 0.875rem;
        transition: border-color 0.15s ease;

        &:focus {
          outline: none;
          border-color: rgba(212, 175, 55, 0.65);
          box-shadow: 0 0 0 2px rgba(212, 175, 55, 0.16);
        }

        &:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        &::placeholder {
          color: #475569;
        }
      }
    }

    .submit-btn {
      margin-top: 6px;
      background: #2563eb;
      color: white;
      border: none;
      padding: 11px 16px;
      border-radius: 6px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: background 0.15s ease;

      &:hover:not(:disabled) {
        background: #1d4ed8;
      }

      &:disabled {
        opacity: 0.65;
        cursor: not-allowed;
      }
    }

    .card-footer {
      text-align: center;
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid #1a2234;
      display: flex;
      flex-direction: column;
      gap: 10px;

      .auth-switch {
        margin: 0;
        font-size: 0.82rem;
        color: #94a3b8;
      }

      .auth-link {
        color: #e6c86e;
        font-weight: 600;
        text-decoration: none;
        margin-left: 4px;

        &:hover {
          text-decoration: underline;
        }
      }

      .footer-note {
        font-size: 0.72rem;
        color: #475569;
      }
    }
  `]
})
export class LoginComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  email = '';
  password = '';
  errorMessage = '';
  sessionMessage = '';
  successMessage = '';
  isLoading = false;
  private returnUrl = '/dashboard';

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        if (params.get('reason') === 'session_expired') {
          this.sessionMessage = 'Sua sessão expirou. Faça login novamente para continuar.';
        } else {
          this.sessionMessage = '';
        }

        if (params.get('registered') === 'true') {
          this.successMessage = 'Conta criada com sucesso! Faça login para acessar a plataforma.';
        } else {
          this.successMessage = '';
        }

        const prefilledEmail = params.get('email')?.trim();
        if (prefilledEmail && !this.email) {
          this.email = prefilledEmail;
        }

        this.returnUrl = this.resolveSafeReturnUrl(params.get('returnUrl'));
      });
  }

  onLogin(): void {
    if (this.isLoading) {
      return;
    }

    this.errorMessage = '';
    this.sessionMessage = '';
    this.successMessage = '';

    const trimmedEmail = this.email.trim();
    if (!trimmedEmail || !this.password) {
      this.errorMessage = 'Por favor, informe e-mail e senha.';
      return;
    }

    this.isLoading = true;
    this.authService
      .login(trimmedEmail, this.password)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading = false;
        })
      )
      .subscribe({
        next: () => {
          this.router.navigateByUrl(this.returnUrl);
        },
        error: (err: unknown) => {
          this.errorMessage = this.resolveLoginErrorMessage(err);
        }
      });
  }

  private resolveSafeReturnUrl(rawUrl: string | null): string {
    if (!rawUrl || !rawUrl.startsWith('/') || rawUrl.startsWith('//') || rawUrl.startsWith('/login')) {
      return '/dashboard';
    }
    return rawUrl;
  }

  private resolveLoginErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return 'E-mail ou senha incorretos.';
      }
      if (error.status === 403) {
        return 'Usuário inativo ou acesso negado.';
      }
      if (error.status === 400) {
        return 'Dados inválidos. Verifique o e-mail e a senha informados.';
      }
      if (error.status === 0) {
        return 'Não foi possível conectar ao servidor. Verifique se o backend está disponível e tente novamente.';
      }
    }

    return 'Erro inesperado ao autenticar. Tente novamente em instantes.';
  }
}
