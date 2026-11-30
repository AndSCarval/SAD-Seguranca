import { Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import {
  RegisterRequest,
  USER_ROLE_OPTIONS,
  UserRole,
  VALID_USER_ROLES
} from '../../core/models/user-session.model';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function notBlankValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (typeof value !== 'string' || value.length === 0) {
      return null;
    }
    return value.trim().length === 0 ? { blank: true } : null;
  };
}

function trimmedEmailValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (typeof value !== 'string' || value.trim().length === 0) {
      return null;
    }
    return EMAIL_PATTERN.test(value.trim()) ? null : { email: true };
  };
}

function validUserRoleValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (!value) {
      return null;
    }
    return VALID_USER_ROLES.includes(value as UserRole) ? null : { invalidRole: true };
  };
}

function passwordMatchValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get('password')?.value as string | null;
    const confirmPassword = group.get('confirmPassword')?.value as string | null;
    if (!password || !confirmPassword) {
      return null;
    }
    return password === confirmPassword ? null : { passwordMismatch: true };
  };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card sad-fade-slide-up">
        <!-- Cabeçalho Institucional -->
        <div class="brand-header">
          <div class="brand-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
          </div>
          <h1>Aegis</h1>
          <p class="subtitle">Crie sua conta para acessar a plataforma</p>
        </div>

        <!-- Confirmação de Cadastro -->
        <div class="alert-message success-message" *ngIf="successMessage">
          {{ successMessage }}
        </div>

        <!-- Mensagem de Erro da API -->
        <div class="alert-message" *ngIf="errorMessage">
          {{ errorMessage }}
        </div>

        <!-- Formulário de Cadastro -->
        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="register-form" novalidate>
          <div class="form-group">
            <label for="name">Nome Completo</label>
            <input
              type="text"
              id="name"
              formControlName="name"
              autocomplete="name"
              placeholder="Ex.: Mariana Costa"
              class="form-input"
              [class.invalid]="showFieldError('name')"
            />
            <span class="field-error" *ngIf="showFieldError('name')">
              {{ getFieldErrorMessage('name') }}
            </span>
          </div>

          <div class="form-group">
            <label for="email">E-mail Corporativo</label>
            <input
              type="email"
              id="email"
              formControlName="email"
              autocomplete="email"
              placeholder="seu.email@organizacao.com.br"
              class="form-input"
              [class.invalid]="showFieldError('email')"
            />
            <span class="field-error" *ngIf="showFieldError('email')">
              {{ getFieldErrorMessage('email') }}
            </span>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="password">Senha</label>
              <input
                type="password"
                id="password"
                formControlName="password"
                autocomplete="new-password"
                placeholder="Mínimo 8 caracteres"
                class="form-input"
                [class.invalid]="showFieldError('password')"
              />
              <span class="field-error" *ngIf="showFieldError('password')">
                {{ getFieldErrorMessage('password') }}
              </span>
            </div>

            <div class="form-group">
              <label for="confirmPassword">Confirmar Senha</label>
              <input
                type="password"
                id="confirmPassword"
                formControlName="confirmPassword"
                autocomplete="new-password"
                placeholder="Repita a senha"
                class="form-input"
                [class.invalid]="showConfirmPasswordError()"
              />
              <span class="field-error" *ngIf="showConfirmPasswordError()">
                {{ getConfirmPasswordErrorMessage() }}
              </span>
            </div>
          </div>

          <div class="form-group">
            <label for="role">Perfil de Acesso</label>
            <select
              id="role"
              formControlName="role"
              class="form-input form-select"
              [class.invalid]="showFieldError('role')"
            >
              <option value="" disabled>Selecione um perfil de acesso</option>
              <option *ngFor="let option of roleOptions" [value]="option.value">
                {{ option.label }}
              </option>
            </select>
            <span class="field-error" *ngIf="showFieldError('role')">
              {{ getFieldErrorMessage('role') }}
            </span>
          </div>

          <button type="submit" class="submit-btn" [disabled]="isLoading">
            <span>{{ isLoading ? 'Cadastrando...' : 'Criar Conta' }}</span>
            <svg *ngIf="!isLoading" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </form>

        <div class="card-footer">
          <p class="auth-switch">
            Já tem uma conta?
            <a routerLink="/login" class="auth-link">Entrar</a>
          </p>
          <span class="footer-note">Ambiente Seguro • Aegis</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper {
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
        opacity: 0.20;
        filter: saturate(0.85) contrast(1.04);
        pointer-events: none;
      }

      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(
          circle at center,
          rgba(9, 13, 22, 0.34) 0%,
          rgba(9, 13, 22, 0.82) 68%,
          rgba(9, 13, 22, 0.95) 100%
        );
        box-shadow:
          inset 0 0 0 1px rgba(212, 175, 55, 0.2),
          inset 0 0 56px rgba(212, 175, 55, 0.06);
        pointer-events: none;
      }
    }

    .auth-card {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 480px;
      background: rgba(15, 22, 36, 0.88);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(212, 175, 55, 0.28);
      border-radius: 12px;
      padding: 34px 30px;
      box-shadow:
        0 16px 40px rgba(0, 0, 0, 0.62),
        0 0 24px rgba(212, 175, 55, 0.06);
    }

    .brand-header {
      text-align: center;
      margin-bottom: 24px;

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
      margin-bottom: 16px;

      &.success-message {
        background: rgba(16, 185, 129, 0.12);
        border-color: rgba(16, 185, 129, 0.35);
        color: #34d399;
      }
    }

    .register-form {
      display: flex;
      flex-direction: column;
      gap: 15px;
    }

    .form-row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;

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
        width: 100%;
        box-sizing: border-box;

        &:focus {
          outline: none;
          border-color: rgba(212, 175, 55, 0.65);
          box-shadow: 0 0 0 2px rgba(212, 175, 55, 0.16);
        }

        &:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        &.invalid {
          border-color: rgba(239, 68, 68, 0.7);
        }

        &::placeholder {
          color: #475569;
        }
      }

      .form-select {
        cursor: pointer;

        option {
          background: #0f1624;
          color: #f8fafc;
        }
      }

      .field-error {
        font-size: 0.73rem;
        color: #f87171;
        line-height: 1.3;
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
      margin-top: 22px;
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

    @media (max-width: 520px) {
      .auth-card {
        padding: 28px 20px;
      }

      .form-row {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly roleOptions = USER_ROLE_OPTIONS;

  readonly registerForm = this.fb.group(
    {
      name: ['', [Validators.required, notBlankValidator(), Validators.maxLength(150)]],
      email: ['', [Validators.required, trimmedEmailValidator(), Validators.maxLength(180)]],
      password: ['', [Validators.required, notBlankValidator(), Validators.minLength(8), Validators.maxLength(128)]],
      confirmPassword: ['', [Validators.required]],
      role: ['', [Validators.required, validUserRoleValidator()]]
    },
    { validators: passwordMatchValidator() }
  );

  isLoading = false;
  submitted = false;
  errorMessage = '';
  successMessage = '';

  showFieldError(controlName: 'name' | 'email' | 'password' | 'role'): boolean {
    const control = this.registerForm.get(controlName);
    return Boolean(control && control.invalid && (control.touched || control.dirty || this.submitted));
  }

  showConfirmPasswordError(): boolean {
    const control = this.registerForm.get('confirmPassword');
    if (!control) {
      return false;
    }
    const interacted = control.touched || control.dirty || this.submitted;
    return interacted && (control.invalid || this.registerForm.hasError('passwordMismatch'));
  }

  getFieldErrorMessage(controlName: 'name' | 'email' | 'password' | 'role'): string {
    const control = this.registerForm.get(controlName);
    if (!control || !control.errors) {
      return '';
    }

    if (controlName === 'name') {
      if (control.hasError('required') || control.hasError('blank')) {
        return 'Informe o nome completo.';
      }
      if (control.hasError('maxlength')) {
        return 'O nome deve ter no máximo 150 caracteres.';
      }
    }

    if (controlName === 'email') {
      if (control.hasError('required')) {
        return 'Informe o e-mail corporativo.';
      }
      if (control.hasError('email')) {
        return 'Informe um e-mail válido.';
      }
      if (control.hasError('maxlength')) {
        return 'O e-mail deve ter no máximo 180 caracteres.';
      }
    }

    if (controlName === 'password') {
      if (control.hasError('required') || control.hasError('blank')) {
        return 'Informe uma senha.';
      }
      if (control.hasError('minlength')) {
        return 'A senha deve ter no mínimo 8 caracteres.';
      }
      if (control.hasError('maxlength')) {
        return 'A senha deve ter no máximo 128 caracteres.';
      }
    }

    if (controlName === 'role') {
      if (control.hasError('required')) {
        return 'Selecione um perfil de acesso.';
      }
      if (control.hasError('invalidRole')) {
        return 'Perfil selecionado inválido.';
      }
    }

    return 'Campo inválido.';
  }

  getConfirmPasswordErrorMessage(): string {
    const control = this.registerForm.get('confirmPassword');
    if (control?.hasError('required')) {
      return 'Confirme a senha informada.';
    }
    if (this.registerForm.hasError('passwordMismatch')) {
      return 'As senhas não conferem.';
    }
    return '';
  }

  onSubmit(): void {
    if (this.isLoading) {
      return;
    }

    this.submitted = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.registerForm.markAllAsTouched();

    if (this.registerForm.invalid) {
      return;
    }

    const raw = this.registerForm.getRawValue();
    const payload: RegisterRequest = {
      name: (raw.name ?? '').trim(),
      email: (raw.email ?? '').trim(),
      password: raw.password ?? '',
      role: raw.role as UserRole
    };

    this.isLoading = true;
    this.registerForm.disable({ emitEvent: false });

    this.authService
      .register(payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading = false;
          this.registerForm.enable({ emitEvent: false });
        })
      )
      .subscribe({
        next: created => {
          this.successMessage = 'Conta criada com sucesso! Redirecionando para o login...';
          this.router.navigate(['/login'], {
            queryParams: {
              registered: 'true',
              email: created.email
            }
          });
        },
        error: (err: unknown) => {
          this.errorMessage = this.resolveRegisterErrorMessage(err);
        }
      });
  }

  private resolveRegisterErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 409) {
        return 'Este e-mail já está cadastrado. Utilize outro e-mail ou faça login.';
      }
      if (error.status === 400) {
        const backendDetail = error.error?.details?.[0];
        const backendMessage = error.error?.message;
        return backendDetail || backendMessage || 'Dados inválidos. Verifique os campos informados.';
      }
      if (error.status === 0) {
        return 'Não foi possível conectar ao servidor. Verifique se o backend está disponível e tente novamente.';
      }
    }

    return 'Erro inesperado ao realizar o cadastro. Tente novamente em instantes.';
  }
}
