import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UserProfile } from '../../core/models/user-session.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrapper">
      <div class="login-card">
        <!-- Cabeçalho Institucional -->
        <div class="brand-header">
          <div class="brand-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
          </div>
          <h1>SAD-Segurança</h1>
          <p class="subtitle">Sistema de Apoio à Decisão para Priorização de Riscos</p>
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
              required 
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
              required 
              placeholder="••••••••••••"
              class="form-input"
            />
          </div>

          <!-- Acesso Rápido para Avaliação -->
          <div class="quick-access">
            <span class="quick-access-label">Preenchimento rápido:</span>
            <div class="quick-chips">
              <button 
                type="button" 
                class="chip-btn" 
                *ngFor="let p of mockPersonas"
                [class.active]="selectedPersona.id === p.id"
                (click)="selectPersona(p)"
              >
                {{ p.role }}
              </button>
            </div>
          </div>

          <button type="submit" class="submit-btn">
            <span>Acessar Plataforma</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </form>

        <div class="card-footer">
          <span>Ambiente Seguro • SAD-Segurança</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-wrapper {
      min-height: 100vh;
      background: #090d16;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }

    .login-card {
      width: 100%;
      max-width: 440px;
      background: #0f1624;
      border: 1px solid #1e293b;
      border-radius: 12px;
      padding: 36px 32px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }

    .brand-header {
      text-align: center;
      margin-bottom: 28px;

      .brand-icon {
        width: 48px;
        height: 48px;
        background: linear-gradient(135deg, #3b82f6, #6366f1);
        color: white;
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 14px;
      }

      h1 {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: -0.01em;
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
          border-color: #3b82f6;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
        }

        &::placeholder {
          color: #475569;
        }
      }
    }

    .quick-access {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-top: 4px;

      .quick-access-label {
        font-size: 0.7rem;
        color: #64748b;
        font-weight: 500;
      }

      .quick-chips {
        display: flex;
        gap: 6px;

        .chip-btn {
          flex: 1;
          background: #131c2e;
          border: 1px solid #243048;
          color: #94a3b8;
          padding: 6px 8px;
          border-radius: 4px;
          font-size: 0.72rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;

          &:hover {
            color: #f1f5f9;
            background: #1a253c;
          }

          &.active {
            background: rgba(59, 130, 246, 0.15);
            border-color: #3b82f6;
            color: #60a5fa;
          }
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

      &:hover {
        background: #1d4ed8;
      }
    }

    .card-footer {
      text-align: center;
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid #1a2234;
      font-size: 0.72rem;
      color: #475569;
    }
  `]
})
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  mockPersonas = this.authService.mockPersonas;
  selectedPersona: UserProfile = this.mockPersonas[0];
  email = this.selectedPersona.email;
  password = '••••••••••••';
  errorMessage = '';

  selectPersona(persona: UserProfile): void {
    this.selectedPersona = persona;
    this.email = persona.email;
    this.errorMessage = '';
  }

  onLogin(): void {
    if (!this.email || !this.password) {
      this.errorMessage = 'Por favor, preencha todos os campos.';
      return;
    }

    if (this.selectedPersona && this.email === this.selectedPersona.email) {
      this.authService.loginWithPersona(this.selectedPersona);
    } else {
      this.authService.login(this.email, this.password);
    }

    this.router.navigate(['/dashboard']);
  }
}
