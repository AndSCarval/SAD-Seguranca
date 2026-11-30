import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { PermissionService } from '../../core/services/permission.service';
import { ApplicationRisk, CriterionBreakdown, DataSensitivity, TriggeredRule } from '../../core/models/application-risk.model';
import { PriorityBadgeComponent } from '../../shared/components/priority-badge/priority-badge.component';
import { ClusterBadgeComponent } from '../../shared/components/cluster-badge/cluster-badge.component';

export interface ActionPlanItem {
  action: string;
  justification: string;
  priority: string;
  expectedObjective: string;
  urgencyClass?: 'crit' | 'high' | 'medium' | 'low';
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, PriorityBadgeComponent, ClusterBadgeComponent],
  template: `
    <div class="reports-container sad-route-view">
      <!-- Cabeçalho (Oculto na impressão) -->
      <div class="page-header no-print">
        <div class="header-text">
          <h1>Relatórios e Decisão</h1>
          <p class="header-sub">Documento operacional de priorização e registro da decisão de segurança.</p>
        </div>
        <div class="header-actions">
          <button *ngIf="canViewFullReports" class="btn btn-secondary" (click)="printReport()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 6 2 18 2 18 9"></polyline>
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
              <rect x="6" y="14" width="12" height="8"></rect>
            </svg>
            <span>Imprimir / Exportar PDF</span>
          </button>
        </div>
      </div>

      <div class="limited-access-banner sad-fade-slide-up no-print" *ngIf="!canViewFullReports">
        Visualização operacional resumida: a exportação de relatórios em PDF e o detalhamento completo de pesos e histórico são restritos aos perfis de gestão, risco e auditoria.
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
      <div class="report-document sad-fade-in" *ngIf="currentApp">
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
            <button *ngIf="canViewFullReports" class="text-btn no-print" (click)="toggleWeightsTable()">
              {{ showWeightsTable ? 'Ocultar tabela detalhada' : 'Exibir tabela de critérios e pesos' }}
            </button>
          </div>
          
          <ng-container *ngIf="currentApp.criteriaBreakdown.length > 0; else noKeyFactors">
            <div class="top-factors-list" *ngIf="topFactors.length > 0; else noPositiveFactors">
              <div class="factor-card" *ngFor="let factor of topFactors; let i = index" [class.operational]="isOperationalCriterion(factor.indicatorCode)">
                <div class="factor-head">
                  <div class="factor-title-group">
                    <span class="factor-rank">{{ i + 1 }}º</span>
                    <strong>{{ getCriterionLabel(factor.indicatorCode) }}</strong>
                    <span class="factor-nature-tag" [class.operational]="isOperationalCriterion(factor.indicatorCode)">
                      {{ getCriterionNatureLabel(factor.indicatorCode) }}
                    </span>
                  </div>
                  <span class="factor-points">+{{ factor.contributionPoints | number:'1.1-2' }} pts no RPI</span>
                </div>
                <div class="factor-observed">
                  Valor avaliado: <strong>{{ formatObservedValue(factor.indicatorCode, factor.observedValue) }}</strong>
                </div>
                <p class="factor-explanation">{{ getFactorExplanation(factor) }}</p>
              </div>
            </div>

            <ng-template #noPositiveFactors>
              <div class="clean-box">
                <span>Nenhum dos critérios avaliados gerou pontuação positiva de risco nesta avaliação.</span>
              </div>
            </ng-template>

            <!-- Influência das Regras de Negócio na Prioridade -->
            <div class="rules-influence-group">
              <div class="rules-influence-card changed" *ngIf="hasPriorityChange()">
                <div class="influence-header">
                  <span class="influence-badge changed">Prioridade alterada por regra de negócio</span>
                  <span class="priority-transition">
                    RPI ({{ currentApp.rpiScore }} pts): <strong>{{ currentApp.initialPriority }}</strong>
                    ➔ Final: <strong>{{ currentApp.priorityLevel }}</strong>
                  </span>
                </div>
                <p class="influence-summary" *ngFor="let rule of priorityChangingRules">
                  <strong>{{ rule.code }} — {{ rule.title }}:</strong> {{ rule.impact }}
                </p>
              </div>

              <div class="rules-influence-card confirmed" *ngIf="!hasPriorityChange() && priorityConfirmingRules.length > 0">
                <div class="influence-header">
                  <span class="influence-badge confirmed">Regra acionada sem alteração de prioridade</span>
                  <span class="priority-transition">
                    Prioridade mantida em <strong>{{ currentApp.priorityLevel }}</strong> (RPI: {{ currentApp.rpiScore }} pts)
                  </span>
                </div>
                <p class="influence-summary" *ngFor="let rule of priorityConfirmingRules">
                  <strong>{{ rule.code }} — {{ rule.title }}:</strong> {{ rule.impact }}
                </p>
              </div>

              <div class="rules-influence-card neutral" *ngIf="!hasPriorityChange() && priorityConfirmingRules.length === 0">
                <div class="influence-header">
                  <span class="influence-badge neutral">Definida diretamente pela pontuação RPI</span>
                  <span class="priority-transition">
                    Prioridade final: <strong>{{ currentApp.priorityLevel }}</strong> (RPI: {{ currentApp.rpiScore }} pts)
                  </span>
                </div>
                <p class="influence-summary">
                  Nenhuma regra de negócio alterou a prioridade calculada pela pontuação ponderada.
                </p>
              </div>

              <div class="rules-influence-card alert-only" *ngIf="alertOnlyRules.length > 0 || currentApp.technicalDebtAlert">
                <div class="influence-header">
                  <span class="influence-badge alert-only">Alerta operacional (não altera a prioridade)</span>
                </div>
                <ng-container *ngIf="alertOnlyRules.length > 0; else fallbackTechDebtAlert">
                  <p class="influence-summary" *ngFor="let alertRule of alertOnlyRules">
                    <strong>{{ alertRule.code }} — {{ alertRule.title }}:</strong> {{ alertRule.impact }}
                  </p>
                </ng-container>
                <ng-template #fallbackTechDebtAlert>
                  <p class="influence-summary">
                    <strong>R4 — Alerta de Dívida Técnica Acumulada:</strong> Volume elevado de vulnerabilidades totais (≥ 15), sinalizando ampla superfície de ataque sem alterar a prioridade calculada.
                  </p>
                </ng-template>
              </div>
            </div>
          </ng-container>

          <ng-template #noKeyFactors>
            <div class="clean-box">
              <span>
                {{ currentApp.rpiScore === null
                  ? 'Esta aplicação ainda não possui avaliação oficial registrada. Os fatores determinantes serão apresentados após a realização da avaliação.'
                  : 'A decomposição dos fatores determinantes não está disponível para esta avaliação.' }}
              </span>
            </div>
          </ng-template>

          <!-- Tabela Secundária de Pesos e Critérios -->
          <div class="weights-table-container sad-fade-slide-up" *ngIf="canViewFullReports && showWeightsTable">
            <table class="simple-table" *ngIf="currentApp.criteriaBreakdown.length > 0; else noCriteriaBreakdown">
              <thead>
                <tr>
                  <th>Critério</th>
                  <th>Valor Observado</th>
                  <th>Valor Normalizado</th>
                  <th>Peso</th>
                  <th>Contribuição</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of currentApp.criteriaBreakdown">
                  <td>{{ getCriterionLabel(item.indicatorCode) }}</td>
                  <td>{{ formatObservedValue(item.indicatorCode, item.observedValue) }}</td>
                  <td>{{ item.normalizedValue | percent:'1.0-1' }}</td>
                  <td>{{ item.weight | percent:'1.0-0' }}</td>
                  <td>{{ item.contributionPoints | number:'1.1-2' }} pts</td>
                </tr>
              </tbody>
            </table>

            <ng-template #noCriteriaBreakdown>
              <div class="clean-box">
                <span>A decomposição de critérios e pesos não está disponível para esta avaliação.</span>
              </div>
            </ng-template>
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
                <span class="rule-role-badge" [class.altered]="r.altersPriority" [class.alert-only]="isAlertOnlyRule(r)">
                  {{ getRuleRoleLabel(r) }}
                </span>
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
          <p class="action-intro" *ngIf="actionPlanItems.length > 0">
            Recomendações orientadas pelos indicadores do snapshot da avaliação, regras acionadas e prioridade oficial ({{ currentApp.priorityLevel }} — RPI {{ currentApp.rpiScore }} pts):
          </p>

          <div class="action-steps" *ngIf="actionPlanItems.length > 0; else noRecommendedActions">
            <div class="step-card" *ngFor="let item of actionPlanItems; let i = index" [ngClass]="'prio-' + (item.urgencyClass ?? 'medium')">
              <div class="step-head">
                <span class="step-num">{{ i < 9 ? '0' + (i + 1) : (i + 1) }}</span>
                <strong class="step-title">{{ item.action }}</strong>
                <span class="step-prio-badge" [ngClass]="'prio-' + (item.urgencyClass ?? 'medium')">{{ item.priority }}</span>
              </div>
              <p class="step-meta"><strong>Justificativa:</strong> {{ item.justification }}</p>
              <p class="step-meta"><strong>Objetivo esperado:</strong> {{ item.expectedObjective }}</p>
            </div>
          </div>

          <ng-template #noRecommendedActions>
            <div class="clean-box">
              <span>
                {{ currentApp.rpiScore === null
                  ? 'Esta aplicação ainda não possui avaliação oficial registrada. O plano de ação será gerado após a realização da avaliação de risco.'
                  : 'Não há dados de decomposição disponíveis nesta avaliação para gerar o plano de ação detalhado.' }}
              </span>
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

    .limited-access-banner {
      background: rgba(59, 130, 246, 0.1);
      border: 1px solid rgba(59, 130, 246, 0.3);
      color: #93c5fd;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 0.82rem;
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

    .top-factors-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .factor-card {
      background: #131c2e;
      border: 1px solid #1e293b;
      border-left: 3px solid #3b82f6;
      border-radius: 6px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;

      &.operational {
        border-left-color: #f59e0b;
      }

      .factor-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }

      .factor-title-group {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;

        .factor-rank {
          background: #090d16;
          color: #60a5fa;
          font-size: 0.7rem;
          font-weight: 700;
          padding: 2px 7px;
          border-radius: 4px;
        }

        strong {
          font-size: 0.86rem;
          color: #f8fafc;
        }

        .factor-nature-tag {
          font-size: 0.68rem;
          font-weight: 600;
          padding: 2px 7px;
          border-radius: 999px;
          background: #1e293b;
          color: #93c5fd;

          &.operational {
            background: rgba(245, 158, 11, 0.14);
            color: #fcd34d;
          }
        }
      }

      .factor-points {
        font-size: 0.78rem;
        font-weight: 700;
        color: #f8fafc;
        background: #0f1624;
        border: 1px solid #243048;
        padding: 3px 8px;
        border-radius: 4px;
      }

      .factor-observed {
        font-size: 0.75rem;
        color: #94a3b8;

        strong {
          color: #e2e8f0;
        }
      }

      .factor-explanation {
        margin: 0;
        font-size: 0.78rem;
        color: #cbd5e1;
        line-height: 1.45;
      }
    }

    .rules-influence-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 4px;
    }

    .rules-influence-card {
      background: #131c2e;
      border: 1px solid #1e293b;
      border-radius: 6px;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;

      &.changed {
        border-left: 3px solid #ef4444;
      }

      &.confirmed {
        border-left: 3px solid #38bdf8;
      }

      &.neutral {
        border-left: 3px solid #10b981;
      }

      &.alert-only {
        border-left: 3px solid #f59e0b;
      }

      .influence-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }

      .influence-badge {
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        padding: 2px 8px;
        border-radius: 4px;

        &.changed {
          background: rgba(239, 68, 68, 0.16);
          color: #fca5a5;
        }

        &.confirmed {
          background: rgba(56, 189, 248, 0.15);
          color: #7dd3fc;
        }

        &.neutral {
          background: rgba(16, 185, 129, 0.15);
          color: #6ee7b7;
        }

        &.alert-only {
          background: rgba(245, 158, 11, 0.16);
          color: #fcd34d;
        }
      }

      .priority-transition {
        font-size: 0.76rem;
        color: #cbd5e1;

        strong {
          color: #f8fafc;
        }
      }

      .influence-summary {
        margin: 0;
        font-size: 0.78rem;
        color: #cbd5e1;
        line-height: 1.45;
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
        flex-wrap: wrap;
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

        .rule-role-badge {
          margin-left: auto;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 2px 8px;
          border-radius: 999px;
          background: #1e293b;
          color: #cbd5e1;

          &.altered {
            background: rgba(239, 68, 68, 0.16);
            color: #fca5a5;
          }

          &.alert-only {
            background: rgba(245, 158, 11, 0.16);
            color: #fcd34d;
          }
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
      gap: 10px;

      .step-card {
        background: #131c2e;
        border: 1px solid #1e293b;
        border-left: 3px solid #3b82f6;
        border-radius: 6px;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 6px;

        &.prio-crit { border-left-color: #ef4444; }
        &.prio-high { border-left-color: #f59e0b; }
        &.prio-medium { border-left-color: #3b82f6; }
        &.prio-low { border-left-color: #10b981; }

        .step-head {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .step-num {
          font-size: 0.72rem;
          font-weight: 700;
          color: #60a5fa;
          background: #090d16;
          padding: 2px 7px;
          border-radius: 4px;
        }

        .step-title {
          font-size: 0.84rem;
          color: #f8fafc;
        }

        .step-prio-badge {
          margin-left: auto;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 2px 8px;
          border-radius: 999px;
          background: #1e293b;
          color: #cbd5e1;

          &.prio-crit {
            background: rgba(239, 68, 68, 0.16);
            color: #fca5a5;
          }

          &.prio-high {
            background: rgba(245, 158, 11, 0.16);
            color: #fcd34d;
          }

          &.prio-medium {
            background: rgba(59, 130, 246, 0.16);
            color: #93c5fd;
          }

          &.prio-low {
            background: rgba(16, 185, 129, 0.15);
            color: #6ee7b7;
          }
        }

        .step-meta {
          margin: 0;
          font-size: 0.77rem;
          color: #cbd5e1;
          line-height: 1.45;

          strong {
            color: #94a3b8;
          }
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
      .doc-section, .spec-card, .factor-card, .rules-influence-card, .rule-card, .step-card {
        background: #f8fafc !important;
        color: black !important;
        border-color: #cbd5e1 !important;
      }
    }
  `]
})
export class ReportsComponent implements OnInit {
  private appDataService = inject(ApplicationDataService);
  private permissionService = inject(PermissionService);
  private route = inject(ActivatedRoute);

  get canViewFullReports(): boolean {
    return this.permissionService.canViewFullReports();
  }

  applications: ApplicationRisk[] = [];
  selectedAppId = '';
  currentApp?: ApplicationRisk;
  showWeightsTable = false;

  topFactors: CriterionBreakdown[] = [];
  priorityChangingRules: TriggeredRule[] = [];
  priorityConfirmingRules: TriggeredRule[] = [];
  alertOnlyRules: TriggeredRule[] = [];
  actionPlanItems: ActionPlanItem[] = [];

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
    this.topFactors = this.getTopDeterminantFactors();
    this.priorityChangingRules = this.getPriorityChangingRules();
    this.priorityConfirmingRules = this.getPriorityConfirmingRules();
    this.alertOnlyRules = this.getAlertOnlyRules();
    this.actionPlanItems = this.buildOfficialActionPlan();
  }

  buildOfficialActionPlan(): ActionPlanItem[] {
    const app = this.currentApp;
    if (!app || app.rpiScore === null || !app.criteriaBreakdown?.length) {
      return [];
    }

    const criteriaMap = new Map<string, CriterionBreakdown>();
    for (const c of app.criteriaBreakdown) {
      criteriaMap.set(c.indicatorCode, c);
    }

    const rules = app.triggeredRules ?? [];
    const hasR1 = rules.some(r => r.code === 'R1' || r.effectCode === 'FORCED_P1');
    const hasR2 = rules.some(r => r.code === 'R2' || r.effectCode === 'ELEVATED_PRIORITY');
    const hasR3 = rules.some(r => r.code === 'R3' || r.effectCode === 'FORCED_P4') && app.priorityLevel === 'P4';
    const hasR4 = rules.some(r => r.code === 'R4' || r.effectCode === 'TECHNICAL_DEBT_ALERT') || Boolean(app.technicalDebtAlert);

    const items: ActionPlanItem[] = [];

    // 1. Ações decorrentes das regras de salvaguarda acionadas (R1-R4)
    if (hasR1) {
      const critItem = criteriaMap.get('critical_vulnerabilities');
      const critCount = critItem ? Number(critItem.observedValue) : 0;
      const critDetail = !Number.isNaN(critCount) && critCount > 0
        ? ` (${critCount} vulnerabilidade${critCount === 1 ? '' : 's'} crítica${critCount === 1 ? '' : 's'} ativa${critCount === 1 ? '' : 's'})`
        : '';
      items.push({
        action: 'Mitigar imediatamente as vulnerabilidades críticas expostas e aplicar bloqueio perimetral (WAF / restrição de acesso externo).',
        justification: `Regra R1 (Hard Stop LGPD) acionada na avaliação pela combinação de exposição pública à Internet, dados Restritos (LGPD) e falhas críticas no snapshot${critDetail}.`,
        priority: 'Imediata (P1 — Hard Stop)',
        expectedObjective: 'Eliminar o vetor de exploração externa sobre dados regulados pela LGPD e remover o enquadramento mandatório em P1.',
        urgencyClass: 'crit'
      });
    }

    if (hasR2) {
      const auditItem = criteriaMap.get('days_since_last_audit');
      const auditDays = auditItem ? Number(auditItem.observedValue) : 0;
      const daysDetail = !Number.isNaN(auditDays) && auditDays > 0 ? ` (${auditDays} dias sem auditoria)` : '';
      items.push({
        action: 'Executar auditoria formal de segurança e revisão independente dos controles da aplicação.',
        justification: `Regra R2 acionada na avaliação por tratar-se de ativo Vital para o negócio com janela superior a 180 dias sem auditoria formal${daysDetail}.`,
        priority: app.priorityLevel === 'P1' ? 'Imediata (Conformidade R2)' : 'Alta (Conformidade R2)',
        expectedObjective: 'Restabelecer a conformidade de governança do sistema vital e eliminar o agravamento automático de prioridade.',
        urgencyClass: app.priorityLevel === 'P1' ? 'crit' : 'high'
      });
    }

    if (hasR4) {
      const totalItem = criteriaMap.get('total_vulnerabilities');
      const totalCount = totalItem ? Number(totalItem.observedValue) : 0;
      const totalDetail = !Number.isNaN(totalCount) && totalCount > 0 ? ` (${totalCount} vulnerabilidades totais)` : '';
      items.push({
        action: 'Executar plano estruturado de redução de dívida técnica com atualização de dependências e correções em lote.',
        justification: `Regra R4 (Alerta de Dívida Técnica) acionada pelo acúmulo de vulnerabilidades totais ≥ 15 no snapshot${totalDetail}, indicando ampla superfície de exposição.`,
        priority: 'Planejada (Dívida Técnica)',
        expectedObjective: 'Reduzir o passivo total de vulnerabilidades para abaixo de 15 e comprimir a superfície contínua de ataque.',
        urgencyClass: 'high'
      });
    }

    // R3 só orienta postura de baixo impacto quando a prioridade final confirmada for P4
    if (hasR3) {
      items.push({
        action: 'Manter monitoramento passivo padrão e aplicação rotineira de atualizações, sem alocação de esforço emergencial.',
        justification: 'Regra R3 (Baixo Impacto) acionada e confirmada com prioridade final P4: aplicação em rede interna, dados públicos e até 100 usuários no snapshot.',
        priority: 'Baixa (Monitoramento)',
        expectedObjective: 'Preservar a capacidade operacional da equipe de segurança para ativos com maior exposição e criticidade.',
        urgencyClass: 'low'
      });
    }

    // 2. Ações complementares derivadas dos indicadores operacionais do snapshot
    const critItem = criteriaMap.get('critical_vulnerabilities');
    const critCount = critItem ? Number(critItem.observedValue) : 0;
    if (critItem && !Number.isNaN(critCount) && critCount > 0 && !hasR1) {
      items.push({
        action: `Priorizar a remediação ${critCount === 1 ? 'da vulnerabilidade crítica identificada' : 'das ' + critCount + ' vulnerabilidades críticas identificadas'} na avaliação.`,
        justification: `O indicador de Vulnerabilidades Críticas registrou valor ${critCount} no snapshot e contribuiu com +${critItem.contributionPoints.toFixed(2)} pts no RPI.`,
        priority: app.priorityLevel === 'P1' ? 'Imediata (P1)' : 'Alta (Ciclo Atual)',
        expectedObjective: 'Zerar vulnerabilidades críticas ativas e reduzir a parcela operacional de maior peso no score RPI.',
        urgencyClass: app.priorityLevel === 'P1' ? 'crit' : 'high'
      });
    }

    const internetItem = criteriaMap.get('internet_exposure');
    if (internetItem && internetItem.observedValue === 'true' && !hasR1) {
      items.push({
        action: 'Revisar controles de borda pública (WAF, autenticação forte, rate limiting e restrição de endpoints expostos).',
        justification: `Aplicação avaliada com exposição direta à Internet no snapshot (+${internetItem.contributionPoints.toFixed(2)} pts no RPI).`,
        priority: app.priorityLevel === 'P1' || app.priorityLevel === 'P2' ? 'Alta (Perímetro)' : 'Média (Preventiva)',
        expectedObjective: 'Fortalecer a proteção perimetral e reduzir a probabilidade de exploração remota a partir da Internet.',
        urgencyClass: app.priorityLevel === 'P1' || app.priorityLevel === 'P2' ? 'high' : 'medium'
      });
    }

    const incidentItem = criteriaMap.get('incident_history');
    const incCount = incidentItem ? Number(incidentItem.observedValue) : 0;
    if (incidentItem && !Number.isNaN(incCount) && incCount > 0) {
      items.push({
        action: 'Conduzir análise de causa raiz dos incidentes anteriores e aprimorar alertas de detecção e resposta (SIEM).',
        justification: `Histórico de ${incCount} incidente${incCount === 1 ? '' : 's'} registrado no snapshot da avaliação (+${incidentItem.contributionPoints.toFixed(2)} pts no RPI).`,
        priority: incCount >= 2 ? 'Alta (Recorrência)' : 'Média (Prevenção)',
        expectedObjective: 'Tratar fragilidades recorrentes de controle e reduzir o risco de novos incidentes neste ativo.',
        urgencyClass: incCount >= 2 ? 'high' : 'medium'
      });
    }

    const auditItem = criteriaMap.get('days_since_last_audit');
    const auditDays = auditItem ? Number(auditItem.observedValue) : 0;
    if (auditItem && !Number.isNaN(auditDays) && auditDays > 180 && !hasR2) {
      items.push({
        action: 'Agendar auditoria técnica de segurança e revisão periódica de conformidade (SAST/DAST).',
        justification: `O snapshot registra ${auditDays} dias desde a última auditoria formal, acima da janela recomendada de 180 dias (+${auditItem.contributionPoints.toFixed(2)} pts no RPI).`,
        priority: 'Planejada (Governança)',
        expectedObjective: 'Restabelecer a validação independente dos controles de segurança e manter o ciclo de auditoria em dia.',
        urgencyClass: 'medium'
      });
    }

    const totalItem = criteriaMap.get('total_vulnerabilities');
    const totalCount = totalItem ? Number(totalItem.observedValue) : 0;
    if (totalItem && !Number.isNaN(totalCount) && totalCount > 0 && totalCount < 15 && !hasR4) {
      items.push({
        action: 'Planejar a correção gradual das vulnerabilidades não críticas nas sprints regulares de manutenção.',
        justification: `O snapshot contabilizou ${totalCount} vulnerabilidade${totalCount === 1 ? '' : 's'} totais (+${totalItem.contributionPoints.toFixed(2)} pts no RPI).`,
        priority: 'Planejada (Manutenção)',
        expectedObjective: 'Reduzir o passivo residual e evitar que o acúmulo atinja o patamar de dívida técnica (15 vulnerabilidades).',
        urgencyClass: 'medium'
      });
    }

    const sensItem = criteriaMap.get('data_sensitivity');
    if (
      sensItem
      && (sensItem.observedValue === 'RESTRITO_LGPD' || sensItem.observedValue === 'CONFIDENCIAL')
      && !hasR1
    ) {
      items.push({
        action: 'Validar controles de proteção de dados (criptografia em trânsito/repouso, controle de acesso mínimo e trilha de auditoria).',
        justification: `O snapshot registra tratamento de dados classificados como ${this.formatSensitivity(sensItem.observedValue as DataSensitivity)} (+${sensItem.contributionPoints.toFixed(2)} pts de impacto estrutural no RPI).`,
        priority: app.priorityLevel === 'P1' || app.priorityLevel === 'P2' ? 'Alta (Proteção de Dados)' : 'Contínua (Conformidade)',
        expectedObjective: 'Assegurar proteção compatível com a sensibilidade dos dados tratados e mitigar impacto regulatório.',
        urgencyClass: app.priorityLevel === 'P1' || app.priorityLevel === 'P2' ? 'high' : 'medium'
      });
    }

    // 3. Diretriz geral coerente com a prioridade final quando não houver fatores operacionais específicos
    if (items.length === 0) {
      items.push(this.buildPriorityGeneralGuideline(app.priorityLevel, app.rpiScore));
    }

    return items;
  }

  private buildPriorityGeneralGuideline(priority: ApplicationRisk['priorityLevel'], rpiScore: number): ActionPlanItem {
    switch (priority) {
      case 'P1':
        return {
          action: 'Estabelecer acompanhamento prioritário de segurança e validar proteções preventivas contínuas para o ativo.',
          justification: `Aplicação classificada com prioridade crítica P1 (RPI ${rpiScore} pts) devido ao elevado peso estrutural no snapshot avaliado.`,
          priority: 'Imediata (P1)',
          expectedObjective: 'Assegurar resiliência e disponibilidade contínua compatíveis com o nível crítico do ativo.',
          urgencyClass: 'crit'
        };
      case 'P2':
        return {
          action: 'Priorizar revisões preventivas de segurança e monitoramento reforçado dentro do ciclo atual de operação.',
          justification: `Aplicação enquadrada em prioridade alta P2 (RPI ${rpiScore} pts) pelos parâmetros estruturais registrados no snapshot.`,
          priority: 'Alta (Ciclo Atual)',
          expectedObjective: 'Manter a postura de segurança controlada e prevenir elevação de risco ao longo do ciclo.',
          urgencyClass: 'high'
        };
      case 'P3':
        return {
          action: 'Manter monitoramento periódico em logs/SIEM e incluir verificações preventivas no backlog regular de engenharia.',
          justification: `Aplicação classificada em prioridade média P3 (RPI ${rpiScore} pts), sem alertas operacionais críticos ativos no snapshot.`,
          priority: 'Média (Backlog)',
          expectedObjective: 'Preservar a estabilidade de segurança com revisões regulares e baixo atrito operacional.',
          urgencyClass: 'medium'
        };
      default:
        return {
          action: 'Manter rotina de monitoramento contínuo passivo e acompanhar a evolução periódica dos indicadores nas próximas reavaliações.',
          justification: `Aplicação classificada em prioridade baixa P4 (RPI ${rpiScore} pts), sem fatores operacionais críticos identificados no snapshot.`,
          priority: 'Baixa (Monitoramento)',
          expectedObjective: 'Conservar a postura residual de baixo risco sem necessidade de intervenção emergencial.',
          urgencyClass: 'low'
        };
    }
  }

  onAppChange(): void {
    this.loadCurrentApp();
  }

  toggleWeightsTable(): void {
    this.showWeightsTable = !this.showWeightsTable;
  }

  getTopDeterminantFactors(): CriterionBreakdown[] {
    if (!this.currentApp || !this.currentApp.criteriaBreakdown?.length) {
      return [];
    }

    return [...this.currentApp.criteriaBreakdown]
      .filter(item => item.contributionPoints > 0)
      .sort((a, b) => {
        const diff = b.contributionPoints - a.contributionPoints;
        if (Math.abs(diff) > 0.0001) {
          return diff;
        }
        return this.getCriterionTieBreakerRank(a.indicatorCode) - this.getCriterionTieBreakerRank(b.indicatorCode);
      })
      .slice(0, 3);
  }

  hasPriorityChange(): boolean {
    if (!this.currentApp || !this.currentApp.initialPriority || !this.currentApp.priorityLevel) {
      return false;
    }
    return this.currentApp.initialPriority !== this.currentApp.priorityLevel;
  }

  getPriorityChangingRules(): TriggeredRule[] {
    if (!this.currentApp) return [];
    return this.currentApp.triggeredRules.filter(rule => rule.altersPriority === true);
  }

  getPriorityConfirmingRules(): TriggeredRule[] {
    if (!this.currentApp) return [];
    return this.currentApp.triggeredRules.filter(
      rule => rule.altersPriority !== true && !this.isAlertOnlyRule(rule)
    );
  }

  getAlertOnlyRules(): TriggeredRule[] {
    if (!this.currentApp) return [];
    return this.currentApp.triggeredRules.filter(rule => this.isAlertOnlyRule(rule));
  }

  isAlertOnlyRule(rule: TriggeredRule): boolean {
    return rule.code === 'R4' || rule.effectCode === 'TECHNICAL_DEBT_ALERT';
  }

  getRuleRoleLabel(rule: TriggeredRule): string {
    if (this.isAlertOnlyRule(rule)) {
      return 'Alerta operacional (não altera a prioridade)';
    }
    if (rule.altersPriority) {
      return 'Alterou a prioridade';
    }
    return 'Sem alteração da prioridade';
  }

  isOperationalCriterion(indicatorCode: string): boolean {
    return indicatorCode === 'critical_vulnerabilities'
      || indicatorCode === 'internet_exposure'
      || indicatorCode === 'total_vulnerabilities'
      || indicatorCode === 'incident_history'
      || indicatorCode === 'days_since_last_audit';
  }

  getCriterionNatureLabel(indicatorCode: string): string {
    return this.isOperationalCriterion(indicatorCode)
      ? 'Exposição / Postura Operacional'
      : 'Impacto Estrutural do Ativo';
  }

  getFactorExplanation(item: CriterionBreakdown): string {
    const raw = item.observedValue ?? '';
    const numeric = Number(raw);

    switch (item.indicatorCode) {
      case 'critical_vulnerabilities':
        if (!Number.isNaN(numeric) && numeric >= 5) {
          return `Foram registradas ${numeric} vulnerabilidades críticas ativas (atingindo o teto deste critério), representando risco imediato de exploração e necessidade de remediação urgente.`;
        }
        if (!Number.isNaN(numeric) && numeric === 1) {
          return 'Foi registrada 1 vulnerabilidade crítica ativa na avaliação, configurando ponto de entrada grave que eleva o risco imediato de comprometimento.';
        }
        return `Foram registradas ${raw} vulnerabilidades críticas ativas na avaliação, elevando diretamente a exposição a falhas exploráveis de alto impacto.`;

      case 'business_criticality':
        switch (raw) {
          case 'VITAL':
            return 'Aplicação classificada como Vital: uma parada ou violação compromete operações centrais do negócio (eleva a pontuação pelo impacto potencial, não por falha técnica).';
          case 'ALTA':
            return 'Aplicação de Alta criticidade para o negócio: incidentes afetam processos relevantes da organização, aumentando o impacto considerado na prioridade.';
          case 'MEDIA':
            return 'Aplicação de criticidade Média, com contribuição moderada na pontuação devido ao impacto parcial em caso de indisponibilidade.';
          case 'BAIXA':
            return 'Aplicação de Baixa criticidade estrutural para o negócio, com impacto limitado sobre operações centrais.';
          default:
            return `Criticidade de negócio classificada como "${raw}" na avaliação.`;
        }

      case 'data_sensitivity':
        switch (raw) {
          case 'RESTRITO_LGPD':
            return 'Trata dados restritos regulados pela LGPD: eventual vazamento acarreta impacto legal, regulatório e reputacional severo, ampliando o risco potencial.';
          case 'CONFIDENCIAL':
            return 'Armazena dados confidenciais de negócio ou financeiros, exigindo controles reforçados de proteção contra acesso indevido.';
          case 'INTERNO':
            return 'Manipula dados de circulação interna corporativa, contribuindo de forma intermediária para o impacto em caso de exposição.';
          case 'PUBLICO':
            return 'Manipula dados públicos, com menor sensibilidade de sigilo na composição da nota.';
          default:
            return `Sensibilidade de dados classificada como "${raw}" na avaliação.`;
        }

      case 'internet_exposure':
        return raw === 'true'
          ? 'Aplicação acessível diretamente pela Internet, ampliando a superfície de exposição a ataques externos.'
          : 'Aplicação restrita à rede interna, sem exposição direta a tráfego público externo.';

      case 'total_vulnerabilities':
        if (!Number.isNaN(numeric) && numeric >= 15) {
          return `Acúmulo de ${numeric} vulnerabilidades totais (atingindo o patamar de dívida técnica ≥ 15), indicando ampla superfície de ataque para saneamento.`;
        }
        return `Total de ${raw} vulnerabilidades registradas na avaliação, indicando carga técnica acumulada que requer acompanhamento no backlog.`;

      case 'incident_history':
        if (!Number.isNaN(numeric) && numeric >= 2) {
          return `Histórico recorrente de ${numeric} incidentes de segurança registrados, sinalizando fragilidade persistente de controles.`;
        }
        return `Registro de ${raw} incidente de segurança anterior, apontando ocorrência prévia que exige atenção preventiva.`;

      case 'days_since_last_audit':
        if (!Number.isNaN(numeric) && numeric >= 365) {
          return `${numeric} dias sem auditoria formal (mais de 1 ano, nível máximo do critério), indicando defasagem severa na verificação dos controles.`;
        }
        if (!Number.isNaN(numeric) && numeric > 180) {
          return `${numeric} dias desde a última auditoria formal (acima do limite recomendado de 180 dias), apontando defasagem de governança.`;
        }
        return `${raw} dias desde a última auditoria formal, refletindo o tempo decorrido sem verificação independente de segurança.`;

      case 'user_count':
        if (!Number.isNaN(numeric) && numeric >= 50000) {
          return `Base ampla de ${numeric.toLocaleString('pt-BR')} usuários atendidos, multiplicando o alcance de um eventual incidente ou indisponibilidade.`;
        }
        if (!Number.isNaN(numeric) && numeric >= 10000) {
          return `Base expressiva de ${numeric.toLocaleString('pt-BR')} usuários atendidos, ampliando o impacto operacional caso ocorra falha.`;
        }
        if (!Number.isNaN(numeric) && numeric >= 1000) {
          return `Base de ${numeric.toLocaleString('pt-BR')} usuários atendidos, gerando alcance moderado na avaliação de impacto.`;
        }
        return `Base reduzida (${raw} usuários atendidos), contribuindo com impacto estrutural restrito pelo alcance limitado.`;

      default:
        return `Critério avaliado com valor observado "${raw}", contribuindo com ${item.contributionPoints} pontos na pontuação RPI.`;
    }
  }

  private getCriterionTieBreakerRank(indicatorCode: string): number {
    switch (indicatorCode) {
      case 'critical_vulnerabilities': return 1;
      case 'internet_exposure': return 2;
      case 'incident_history': return 3;
      case 'total_vulnerabilities': return 4;
      case 'days_since_last_audit': return 5;
      case 'data_sensitivity': return 6;
      case 'business_criticality': return 7;
      case 'user_count': return 8;
      default: return 99;
    }
  }

  getCriterionLabel(indicatorCode: string): string {
    switch (indicatorCode) {
      case 'critical_vulnerabilities': return 'Vulnerabilidades Críticas';
      case 'business_criticality': return 'Criticidade do Negócio';
      case 'data_sensitivity': return 'Sensibilidade dos Dados';
      case 'internet_exposure': return 'Exposição à Internet';
      case 'total_vulnerabilities': return 'Vulnerabilidades Totais';
      case 'incident_history': return 'Histórico de Incidentes';
      case 'days_since_last_audit': return 'Dias desde a Última Auditoria';
      case 'user_count': return 'Quantidade de Usuários';
      default: return indicatorCode;
    }
  }

  formatObservedValue(indicatorCode: string, observedValue: string): string {
    switch (indicatorCode) {
      case 'internet_exposure':
        if (observedValue === 'true') return 'Sim';
        if (observedValue === 'false') return 'Não';
        return observedValue;
      case 'data_sensitivity':
        return this.formatSensitivity(observedValue as DataSensitivity);
      case 'days_since_last_audit':
        return `${observedValue} dias`;
      default:
        return observedValue;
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
