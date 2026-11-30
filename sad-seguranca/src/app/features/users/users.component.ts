import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { UserManagementService } from '../../core/services/user-management.service';
import {
  USER_ROLE_OPTIONS,
  UserRole,
  VALID_USER_ROLES
} from '../../core/models/user-session.model';
import {
  UserCreateRequest,
  UserManagementDto,
  UserUpdateRequest
} from '../../core/models/user-management.model';

function notBlankValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value : '';
  return value.trim().length > 0 ? null : { blank: true };
}

function trimmedEmailValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value.trim() : '';
  if (!value) {
    return null;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailRegex.test(value) ? null : { email: true };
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

const MODAL_CLOSE_DURATION_MS = 160;

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <div class="users-container sad-route-view">
      <!-- Cabeçalho -->
      <div class="page-header">
        <div class="header-text">
          <h1>Gerenciar Usuários</h1>
          <p class="header-sub">
            Administração de contas, perfis de acesso e situação cadastral na plataforma.
          </p>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="btn btn-secondary"
            (click)="loadUsers()"
            [disabled]="isLoading">
            {{ isLoading ? 'Atualizando...' : 'Atualizar lista' }}
          </button>
          <button type="button" class="btn btn-primary" (click)="openCreateModal()">
            + Novo Usuário
          </button>
        </div>
      </div>

      <!-- Indicadores Rápidos -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-title">Total de Usuários</span>
          <div class="kpi-value">{{ totalUsersCount }}</div>
          <span class="kpi-foot">Contas registradas no sistema</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-title">Usuários Ativos</span>
          <div class="kpi-value text-success">{{ activeUsersCount }}</div>
          <span class="kpi-foot">Com acesso habilitado</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-title">Usuários Inativos</span>
          <div class="kpi-value text-muted">{{ inactiveUsersCount }}</div>
          <span class="kpi-foot">Acesso bloqueado logicamente</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-title">CISOs Ativos</span>
          <div class="kpi-value text-blue">{{ activeCisoCount }}</div>
          <span class="kpi-foot">Administradores com acesso pleno</span>
        </div>
      </section>

      <!-- Barra de Filtros e Tabela -->
      <section class="table-section">
        <div class="table-toolbar">
          <div class="toolbar-left">
            <h2>Contas Cadastradas</h2>
            <span class="table-count">({{ filteredUsers.length }} exibidas)</span>
          </div>

          <div class="toolbar-filters">
            <input
              type="text"
              [(ngModel)]="searchQuery"
              placeholder="Buscar por nome, e-mail ou perfil..."
              class="search-field"
              aria-label="Buscar usuários"
            />

            <select [(ngModel)]="selectedRoleFilter" class="filter-dropdown" aria-label="Filtrar por perfil">
              <option value="ALL">Todos os Perfis</option>
              <option *ngFor="let roleOpt of roleOptions" [value]="roleOpt.value">
                {{ roleOpt.label }}
              </option>
            </select>

            <select [(ngModel)]="selectedStatusFilter" class="filter-dropdown" aria-label="Filtrar por situação">
              <option value="ALL">Todas as Situações</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
            </select>
          </div>
        </div>

        <div
          class="feedback-banner sad-fade-slide-up"
          *ngIf="feedbackMessage"
          [ngClass]="'feedback-' + feedbackType"
          role="status">
          <span>{{ feedbackMessage }}</span>
          <button type="button" class="feedback-close" (click)="clearFeedback()" aria-label="Fechar aviso">
            ✕
          </button>
        </div>

        <div class="loading-box sad-fade-in" *ngIf="isLoading && users.length === 0">
          Carregando usuários cadastrados...
        </div>

        <div class="table-container sad-table-reveal" *ngIf="!isLoading || users.length > 0">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Situação</th>
                <th>Data de Cadastro</th>
                <th style="text-align: right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let user of filteredUsers" [class.row-inactive]="!user.active">
                <td>
                  <div class="user-name-wrap">
                    <span class="user-name">{{ user.name }}</span>
                    <span class="self-tag" *ngIf="isSelf(user)">Você</span>
                  </div>
                </td>
                <td class="user-email">{{ user.email }}</td>
                <td>
                  <span class="role-badge" [ngClass]="'role-' + user.role.toLowerCase()">
                    {{ getRoleLabel(user.role) }}
                  </span>
                </td>
                <td>
                  <span class="status-badge" [class.active]="user.active" [class.inactive]="!user.active">
                    {{ user.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td class="created-at">
                  {{ user.createdAt ? (user.createdAt | date: 'dd/MM/yyyy HH:mm') : '—' }}
                </td>
                <td style="text-align: right;">
                  <div class="table-actions">
                    <button
                      type="button"
                      class="action-btn"
                      (click)="openEditModal(user)"
                      [disabled]="busyUserId === user.id">
                      Editar
                    </button>
                    <button
                      type="button"
                      class="action-btn"
                      [ngClass]="user.active ? 'action-danger' : 'action-activate'"
                      (click)="toggleUserStatus(user)"
                      [disabled]="busyUserId === user.id || !canToggleStatus(user)"
                      [title]="getStatusActionTooltip(user)">
                      {{
                        busyUserId === user.id
                          ? (user.active ? 'Inativando...' : 'Ativando...')
                          : (user.active ? 'Inativar' : 'Ativar')
                      }}
                    </button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="filteredUsers.length === 0">
                <td colspan="6" class="empty-table-cell">
                  {{
                    users.length === 0
                      ? 'Nenhum usuário cadastrado no sistema.'
                      : 'Nenhum usuário corresponde aos filtros aplicados.'
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Modal de Cadastro e Edição -->
      <div
        class="modal-backdrop sad-modal-backdrop"
        [class.closing]="isModalClosing"
        *ngIf="isFormModalOpen"
        (click)="closeModal()">
        <div
          class="modal-dialog sad-modal-panel"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="modalMode === 'create' ? 'Novo Usuário' : 'Editar Usuário'"
          (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2>{{ modalMode === 'create' ? 'Cadastrar Novo Usuário' : 'Editar Usuário' }}</h2>
              <p class="modal-sub">
                {{
                  modalMode === 'create'
                    ? 'Defina nome, e-mail, senha inicial e perfil de acesso.'
                    : 'Atualize o nome e o perfil de acesso. O e-mail não pode ser alterado.'
                }}
              </p>
            </div>
            <button type="button" class="modal-close" (click)="closeModal()" aria-label="Fechar modal">
              ✕
            </button>
          </div>

          <form [formGroup]="userForm" (ngSubmit)="submitForm()" novalidate>
            <div class="modal-body">
              <div class="feedback-banner feedback-error" *ngIf="formErrorMessage" role="alert">
                <span>{{ formErrorMessage }}</span>
              </div>

              <div class="form-group">
                <label for="user-name">Nome completo</label>
                <input
                  id="user-name"
                  type="text"
                  formControlName="name"
                  placeholder="Ex.: Mariana Costa"
                  [class.input-invalid]="hasFieldError('name')"
                />
                <span class="field-error" *ngIf="hasFieldError('name')">
                  {{ getFieldError('name') }}
                </span>
              </div>

              <div class="form-group">
                <label for="user-email">E-mail corporativo</label>
                <input
                  id="user-email"
                  type="email"
                  formControlName="email"
                  placeholder="nome@organizacao.com.br"
                  [class.input-invalid]="hasFieldError('email')"
                />
                <span class="field-hint" *ngIf="modalMode === 'edit'">
                  O e-mail é identificador único da conta e não pode ser editado.
                </span>
                <span class="field-error" *ngIf="modalMode === 'create' && hasFieldError('email')">
                  {{ getFieldError('email') }}
                </span>
              </div>

              <div class="form-group" *ngIf="modalMode === 'create'">
                <label for="user-password">Senha inicial</label>
                <input
                  id="user-password"
                  type="password"
                  formControlName="password"
                  placeholder="Mínimo de 8 caracteres"
                  autocomplete="new-password"
                  [class.input-invalid]="hasFieldError('password')"
                />
                <span class="field-error" *ngIf="hasFieldError('password')">
                  {{ getFieldError('password') }}
                </span>
              </div>

              <div class="form-group">
                <label for="user-role">Perfil de acesso</label>
                <select
                  id="user-role"
                  formControlName="role"
                  [class.input-invalid]="hasFieldError('role')">
                  <option value="" disabled>Selecione um perfil...</option>
                  <option *ngFor="let roleOpt of roleOptions" [value]="roleOpt.value">
                    {{ roleOpt.label }}
                  </option>
                </select>
                <span class="field-hint" *ngIf="roleLockReason">
                  {{ roleLockReason }}
                </span>
                <span class="field-error" *ngIf="hasFieldError('role')">
                  {{ getFieldError('role') }}
                </span>
              </div>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                (click)="closeModal()"
                [disabled]="isSubmitting">
                Cancelar
              </button>
              <button type="submit" class="btn btn-primary" [disabled]="isSubmitting">
                {{
                  isSubmitting
                    ? 'Salvando...'
                    : (modalMode === 'create' ? 'Cadastrar Usuário' : 'Salvar Alterações')
                }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .users-container {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 1px solid #1a2234;
      padding-bottom: 16px;
      gap: 16px;
      flex-wrap: wrap;

      h1 {
        margin: 0 0 4px 0;
        font-size: 1.5rem;
        font-weight: 700;
        color: #f8fafc;
      }

      .header-sub {
        margin: 0;
        font-size: 0.85rem;
        color: #64748b;
      }

      .header-actions {
        display: flex;
        gap: 10px;
      }
    }

    .btn {
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.15s ease;

      &:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      &.btn-primary {
        background: #2563eb;
        color: white;
        &:hover:not(:disabled) { background: #1d4ed8; }
      }

      &.btn-secondary {
        background: #131c2e;
        color: #cbd5e1;
        border-color: #243048;
        &:hover:not(:disabled) { background: #1e293b; color: white; }
      }
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
    }

    .kpi-card {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: border-color 0.18s ease, transform 0.18s ease;

      &:hover {
        border-color: #2b3954;
        transform: translateY(-1px);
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

        &.text-success { color: #10b981; }
        &.text-muted { color: #94a3b8; }
        &.text-blue { color: #38bdf8; }
      }

      .kpi-foot {
        font-size: 0.72rem;
        color: #94a3b8;
      }
    }

    .table-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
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
      }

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

    .loading-box {
      background: #0f1624;
      border: 1px solid #1a2234;
      border-radius: 8px;
      padding: 28px 16px;
      text-align: center;
      color: #94a3b8;
      font-size: 0.85rem;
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

      tr:hover td {
        background: rgba(30, 41, 59, 0.3);
      }

      tr.row-inactive td {
        opacity: 0.75;
      }
    }

    .user-name-wrap {
      display: flex;
      align-items: center;
      gap: 8px;

      .user-name {
        font-weight: 600;
        color: #f8fafc;
      }

      .self-tag {
        font-size: 0.65rem;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(59, 130, 246, 0.16);
        border: 1px solid rgba(59, 130, 246, 0.4);
        color: #93c5fd;
        text-transform: uppercase;
      }
    }

    .user-email {
      color: #94a3b8;
    }

    .role-badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 0.72rem;
      font-weight: 600;
      background: #131c2e;
      border: 1px solid #243048;
      color: #cbd5e1;

      &.role-ciso {
        background: rgba(59, 130, 246, 0.14);
        border-color: rgba(59, 130, 246, 0.4);
        color: #93c5fd;
      }

      &.role-risk_analyst {
        background: rgba(16, 185, 129, 0.12);
        border-color: rgba(16, 185, 129, 0.35);
        color: #6ee7b7;
      }

      &.role-auditor {
        background: rgba(245, 158, 11, 0.12);
        border-color: rgba(245, 158, 11, 0.35);
        color: #fcd34d;
      }

      &.role-security_operator {
        background: rgba(148, 163, 184, 0.14);
        border-color: rgba(148, 163, 184, 0.35);
        color: #cbd5e1;
      }
    }

    .status-badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 600;

      &.active {
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.35);
        color: #6ee7b7;
      }

      &.inactive {
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(239, 68, 68, 0.35);
        color: #fca5a5;
      }
    }

    .created-at {
      color: #94a3b8;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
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
        padding: 4px 10px;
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
          opacity: 0.5;
          cursor: not-allowed;
        }

        &.action-activate {
          border-color: rgba(16, 185, 129, 0.45);
          color: #6ee7b7;

          &:hover:not(:disabled) {
            background: rgba(16, 185, 129, 0.16);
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
      max-width: 520px;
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
        margin: 4px 0 0 0;
        font-size: 0.78rem;
        color: #94a3b8;
      }

      .modal-close {
        background: transparent;
        border: 1px solid #243048;
        color: #94a3b8;
        border-radius: 6px;
        width: 28px;
        height: 28px;
        cursor: pointer;
      }
    }

    .modal-body {
      padding: 18px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;

      label {
        font-size: 0.78rem;
        font-weight: 600;
        color: #cbd5e1;
      }

      input,
      select {
        background: #131c2e;
        border: 1px solid #243048;
        border-radius: 6px;
        padding: 9px 12px;
        color: #f8fafc;
        font-size: 0.85rem;
        outline: none;

        &:focus { border-color: #3b82f6; }

        &:disabled {
          opacity: 0.65;
          cursor: not-allowed;
          background: #0b111d;
        }

        &.input-invalid {
          border-color: #ef4444;
        }
      }

      .field-hint {
        font-size: 0.72rem;
        color: #94a3b8;
      }

      .field-error {
        font-size: 0.72rem;
        color: #fca5a5;
      }
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding: 14px 22px;
      border-top: 1px solid #1e293b;
    }
  `]
})
export class UsersComponent implements OnInit {
  private userManagementService = inject(UserManagementService);
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  readonly roleOptions = USER_ROLE_OPTIONS;

  users: UserManagementDto[] = [];
  searchQuery = '';
  selectedRoleFilter = 'ALL';
  selectedStatusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';

  isLoading = false;
  isSubmitting = false;
  busyUserId: string | null = null;

  feedbackMessage = '';
  feedbackType: 'success' | 'warning' | 'error' = 'success';

  isFormModalOpen = false;
  isModalClosing = false;
  modalMode: 'create' | 'edit' = 'create';
  editingUser: UserManagementDto | null = null;
  formErrorMessage = '';
  roleLockReason = '';

  private currentUserId: string | null = null;
  private modalCloseTimer: ReturnType<typeof setTimeout> | null = null;

  userForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, notBlankValidator, Validators.minLength(2), Validators.maxLength(120)]],
    email: ['', [Validators.required, trimmedEmailValidator, Validators.maxLength(180)]],
    password: ['', [Validators.required, notBlankValidator, Validators.minLength(8), Validators.maxLength(128)]],
    role: ['', [Validators.required, validUserRoleValidator()]]
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.modalCloseTimer) {
        clearTimeout(this.modalCloseTimer);
      }
    });
  }

  ngOnInit(): void {
    this.currentUserId = this.authService.getCurrentUser()?.id ?? null;
    this.authService.session$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(session => {
        this.currentUserId = session?.user.id ?? null;
      });

    this.loadUsers();
  }

  get totalUsersCount(): number {
    return this.users.length;
  }

  get activeUsersCount(): number {
    return this.users.filter(user => user.active).length;
  }

  get inactiveUsersCount(): number {
    return this.users.filter(user => !user.active).length;
  }

  get activeCisoCount(): number {
    return this.users.filter(user => user.role === 'CISO' && user.active).length;
  }

  get filteredUsers(): UserManagementDto[] {
    const query = this.searchQuery.trim().toLowerCase();

    return this.users.filter(user => {
      const roleLabel = this.getRoleLabel(user.role).toLowerCase();
      const matchesQuery =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query) ||
        roleLabel.includes(query);

      const matchesRole =
        this.selectedRoleFilter === 'ALL' || user.role === this.selectedRoleFilter;

      const matchesStatus =
        this.selectedStatusFilter === 'ALL' ||
        (this.selectedStatusFilter === 'ACTIVE' && user.active) ||
        (this.selectedStatusFilter === 'INACTIVE' && !user.active);

      return matchesQuery && matchesRole && matchesStatus;
    });
  }

  loadUsers(): void {
    this.isLoading = true;
    this.userManagementService
      .listAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: users => {
          this.users = users;
          this.isLoading = false;
        },
        error: err => {
          this.isLoading = false;
          this.showFeedback(this.extractErrorMessage(err, 'load'), 'error');
        }
      });
  }

  getRoleLabel(role: UserRole): string {
    return this.roleOptions.find(opt => opt.value === role)?.label ?? role;
  }

  isSelf(user: UserManagementDto): boolean {
    return this.currentUserId !== null && user.id === this.currentUserId;
  }

  isLastActiveCiso(user: UserManagementDto): boolean {
    return user.role === 'CISO' && user.active && this.activeCisoCount <= 1;
  }

  canToggleStatus(user: UserManagementDto): boolean {
    if (!user.active) {
      return true;
    }
    return !this.isSelf(user) && !this.isLastActiveCiso(user);
  }

  getStatusActionTooltip(user: UserManagementDto): string {
    if (!user.active) {
      return 'Reativar acesso deste usuário';
    }
    if (this.isSelf(user)) {
      return 'Não é permitido inativar a própria conta autenticada';
    }
    if (this.isLastActiveCiso(user)) {
      return 'Não é permitido inativar o último CISO ativo do sistema';
    }
    return 'Inativar acesso deste usuário';
  }

  openCreateModal(): void {
    this.clearPendingModalClose();
    this.modalMode = 'create';
    this.editingUser = null;
    this.formErrorMessage = '';
    this.roleLockReason = '';

    this.userForm.controls.email.setValidators([
      Validators.required,
      trimmedEmailValidator,
      Validators.maxLength(180)
    ]);
    this.userForm.controls.email.enable();

    this.userForm.controls.password.setValidators([
      Validators.required,
      notBlankValidator,
      Validators.minLength(8),
      Validators.maxLength(128)
    ]);
    this.userForm.controls.password.enable();

    this.userForm.controls.role.enable();

    this.userForm.reset({
      name: '',
      email: '',
      password: '',
      role: ''
    });

    this.isFormModalOpen = true;
  }

  openEditModal(user: UserManagementDto): void {
    this.clearPendingModalClose();
    this.modalMode = 'edit';
    this.editingUser = user;
    this.formErrorMessage = '';

    this.userForm.controls.password.clearValidators();
    this.userForm.controls.password.setValue('');
    this.userForm.controls.password.disable();

    this.userForm.controls.email.clearValidators();
    this.userForm.controls.email.disable();

    this.userForm.reset({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role
    });

    if (this.isSelf(user) && user.role === 'CISO') {
      this.roleLockReason = 'Não é permitido remover o próprio perfil CISO.';
      this.userForm.controls.role.disable();
    } else if (this.isLastActiveCiso(user)) {
      this.roleLockReason = 'Não é permitido alterar o perfil do último CISO ativo do sistema.';
      this.userForm.controls.role.disable();
    } else {
      this.roleLockReason = '';
      this.userForm.controls.role.enable();
    }

    this.isFormModalOpen = true;
  }

  closeModal(immediate = false): void {
    if (this.isSubmitting || !this.isFormModalOpen) {
      return;
    }

    this.userForm.controls.password.setValue('');
    this.formErrorMessage = '';

    const finalizeClose = () => {
      this.isFormModalOpen = false;
      this.isModalClosing = false;
      this.editingUser = null;
      this.roleLockReason = '';
      this.userForm.controls.password.setValue('');
      this.modalCloseTimer = null;
    };

    if (immediate || this.prefersReducedMotion()) {
      finalizeClose();
      return;
    }

    this.clearPendingModalClose();
    this.isModalClosing = true;
    this.modalCloseTimer = setTimeout(finalizeClose, MODAL_CLOSE_DURATION_MS);
  }

  submitForm(): void {
    if (this.isSubmitting) {
      return;
    }

    this.userForm.markAllAsTouched();
    if (this.userForm.invalid) {
      this.formErrorMessage = 'Revise os campos obrigatórios destacados antes de salvar.';
      return;
    }

    this.formErrorMessage = '';
    this.isSubmitting = true;
    const raw = this.userForm.getRawValue();

    if (this.modalMode === 'create') {
      const payload: UserCreateRequest = {
        name: raw.name.trim(),
        email: raw.email.trim().toLowerCase(),
        password: raw.password,
        role: raw.role as UserRole
      };

      this.userManagementService
        .create(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: created => {
            this.users = [created, ...this.users];
            this.isSubmitting = false;
            this.closeModal(true);
            this.showFeedback(`Usuário "${created.name}" cadastrado com sucesso.`, 'success');
          },
          error: err => {
            this.isSubmitting = false;
            this.formErrorMessage = this.extractErrorMessage(err, 'create');
          }
        });
      return;
    }

    if (!this.editingUser) {
      this.isSubmitting = false;
      return;
    }

    const targetId = this.editingUser.id;
    const payload: UserUpdateRequest = {
      name: raw.name.trim(),
      role: raw.role as UserRole
    };

    this.userManagementService
      .update(targetId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: updated => {
          this.users = this.users.map(u => (u.id === updated.id ? updated : u));
          this.isSubmitting = false;
          this.closeModal(true);
          this.showFeedback(`Usuário "${updated.name}" atualizado com sucesso.`, 'success');
        },
        error: err => {
          this.isSubmitting = false;
          this.formErrorMessage = this.extractErrorMessage(err, 'update');
        }
      });
  }

  toggleUserStatus(user: UserManagementDto): void {
    if (this.busyUserId === user.id) {
      return;
    }

    if (!this.canToggleStatus(user)) {
      this.showFeedback(this.getStatusActionTooltip(user), 'warning');
      return;
    }

    const nextActive = !user.active;
    const confirmationMessage = nextActive
      ? `Deseja realmente reativar o usuário "${user.name}" (${user.email})?`
      : `Deseja realmente inativar o usuário "${user.name}" (${user.email})? O acesso à plataforma será bloqueado.`;

    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (!window.confirm(confirmationMessage)) {
        return;
      }
    }

    this.busyUserId = user.id;
    this.userManagementService
      .updateStatus(user.id, { active: nextActive })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: updated => {
          this.users = this.users.map(u => (u.id === updated.id ? updated : u));
          this.busyUserId = null;
          this.showFeedback(
            updated.active
              ? `Usuário "${updated.name}" reativado com sucesso.`
              : `Usuário "${updated.name}" inativado com sucesso.`,
            'success'
          );
        },
        error: err => {
          this.busyUserId = null;
          this.showFeedback(this.extractErrorMessage(err, 'status'), 'error');
        }
      });
  }

  clearFeedback(): void {
    this.feedbackMessage = '';
  }

  hasFieldError(fieldName: 'name' | 'email' | 'password' | 'role'): boolean {
    const control = this.userForm.get(fieldName);
    return !!control && control.enabled && control.invalid && (control.dirty || control.touched);
  }

  getFieldError(fieldName: 'name' | 'email' | 'password' | 'role'): string {
    const control = this.userForm.get(fieldName);
    if (!control || !control.errors) {
      return '';
    }

    if (fieldName === 'name') {
      if (control.errors['required'] || control.errors['blank']) {
        return 'Informe o nome completo do usuário.';
      }
      if (control.errors['minlength']) {
        return 'O nome deve ter pelo menos 2 caracteres.';
      }
      if (control.errors['maxlength']) {
        return 'O nome deve ter no máximo 120 caracteres.';
      }
    }

    if (fieldName === 'email') {
      if (control.errors['required']) {
        return 'Informe o e-mail corporativo.';
      }
      if (control.errors['email']) {
        return 'Informe um endereço de e-mail válido.';
      }
      if (control.errors['maxlength']) {
        return 'O e-mail deve ter no máximo 180 caracteres.';
      }
    }

    if (fieldName === 'password') {
      if (control.errors['required'] || control.errors['blank']) {
        return 'Informe a senha inicial.';
      }
      if (control.errors['minlength']) {
        return 'A senha inicial deve ter no mínimo 8 caracteres.';
      }
      if (control.errors['maxlength']) {
        return 'A senha deve ter no máximo 128 caracteres.';
      }
    }

    if (fieldName === 'role') {
      if (control.errors['required'] || control.errors['invalidRole']) {
        return 'Selecione um perfil de acesso válido.';
      }
    }

    return 'Valor inválido.';
  }

  private showFeedback(message: string, type: 'success' | 'warning' | 'error'): void {
    this.feedbackMessage = message;
    this.feedbackType = type;
  }

  private clearPendingModalClose(): void {
    if (this.modalCloseTimer) {
      clearTimeout(this.modalCloseTimer);
      this.modalCloseTimer = null;
    }
    this.isModalClosing = false;
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private extractErrorMessage(err: any, action: 'load' | 'create' | 'update' | 'status'): string {
    const status = err?.status;
    const serverMessage =
      typeof err?.error?.message === 'string' && err.error.message.trim().length > 0
        ? err.error.message.trim()
        : '';

    if (status === 0) {
      return 'Não foi possível conectar ao servidor. Verifique se o backend está em execução.';
    }
    if (status === 403) {
      return 'Acesso negado. Apenas usuários com perfil CISO podem gerenciar usuários.';
    }
    if (status === 404) {
      return serverMessage || 'Usuário não encontrado no sistema.';
    }
    if (status === 409) {
      return serverMessage || 'Já existe um usuário cadastrado com este e-mail.';
    }
    if (status === 400) {
      return (
        serverMessage ||
        'Operação não permitida ou dados inválidos. Verifique as regras cadastrais e tente novamente.'
      );
    }

    if (serverMessage) {
      return serverMessage;
    }

    switch (action) {
      case 'load':
        return 'Não foi possível carregar a lista de usuários.';
      case 'create':
        return 'Não foi possível cadastrar o usuário. Tente novamente.';
      case 'update':
        return 'Não foi possível atualizar o usuário. Tente novamente.';
      case 'status':
        return 'Não foi possível alterar a situação do usuário. Tente novamente.';
    }
  }
}
