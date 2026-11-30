import { Component, DestroyRef, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-flowchart-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="modal-backdrop sad-modal-backdrop" [class.closing]="isClosing" *ngIf="isOpen" (click)="closeModal()">
      <div class="modal-container sad-modal-panel" (click)="$event.stopPropagation()">
        <!-- Header -->
        <div class="modal-header">
          <div class="header-title-group">
            <span class="badge-tag">Arquitetura Metodológica</span>
            <h2>Fluxograma Conceitual de Funcionamento do SAD</h2>
            <p>Representação das etapas de ingestão, funções analíticas, regras de salvaguarda e síntese decisória.</p>
          </div>
          <button class="close-btn" (click)="closeModal()" aria-label="Fechar">
            ✕
          </button>
        </div>

        <!-- Content -->
        <div class="modal-body">
          <div class="flow-steps-grid">
            <!-- Passo 1 -->
            <div class="flow-card step-1">
              <div class="step-num">ETAPA 01</div>
              <h3>Entrada de Dados</h3>
              <p class="step-desc">Coleta de metadados corporativos e relatórios de segurança</p>
              <ul class="step-items">
                <li>• Inventário de Ativos & Aplicações</li>
                <li>• Relatórios de Scanners SAST/DAST</li>
                <li>• Metadados de Negócio & Criticidade</li>
                <li>• Sensibilidade de Dados (LGPD/PCI)</li>
                <li>• Histórico de Incidentes & Auditoria</li>
              </ul>
              <div class="card-connector">↓</div>
            </div>

            <!-- Passo 2 -->
            <div class="flow-card step-2">
              <div class="step-num">ETAPA 02</div>
              <h3>Preparação & Normalização</h3>
              <p class="step-desc">Higienização e mapeamento para domínio escalar</p>
              <ul class="step-items">
                <li>• Higienização e validação de consistência</li>
                <li>• Mapeamento categórico → Escalar [0, 1]</li>
                <li>• Vetorização 4D para análise multivariada</li>
                <li>• Tratamento de drift de conformidade</li>
              </ul>
              <div class="card-connector">↓</div>
            </div>

            <!-- Passo 3 -->
            <div class="flow-card step-3">
              <div class="step-num">ETAPA 03</div>
              <h3>Funções Analíticas Integradas</h3>
              <p class="step-desc">Tripla camada de análise quantitativa e estrutural</p>
              <div class="sub-branches">
                <div class="sub-branch">
                  <strong>3A. Sumarização</strong>
                  <span>Média, Mediana, Desvio Padrão e Detecção de Outliers</span>
                </div>
                <div class="sub-branch">
                  <strong>3B. K-Means (K=3)</strong>
                  <span>Agrupamento em Perfis: Perimetral, LGPD e Estável</span>
                </div>
                <div class="sub-branch">
                  <strong>3C. Score RPI</strong>
                  <span>Soma Ponderada Multicritério (0 a 100 pts)</span>
                </div>
              </div>
              <div class="card-connector">↓</div>
            </div>

            <!-- Passo 4 -->
            <div class="flow-card step-4">
              <div class="step-num">ETAPA 04</div>
              <h3>Motor de Decisão Híbrido</h3>
              <p class="step-desc">Combinação analítica com regras explícitas determinísticas</p>
              <ul class="step-items">
                <li>• <strong>R1 Hard Stop:</strong> Internet + LGPD + Vuln Crítica = P1 Imediata</li>
                <li>• <strong>R2 Drift:</strong> Vital + >180d sem auditoria = Elevação preventiva</li>
                <li>• <strong>R3 Teto P4:</strong> Isolado + Público + Baixo uso = Evita desperdício</li>
                <li>• Síntese: Score + Cluster + Regras → P1, P2, P3, P4</li>
              </ul>
              <div class="card-connector">↓</div>
            </div>

            <!-- Passo 5 -->
            <div class="flow-card step-5">
              <div class="step-num">ETAPA 05</div>
              <h3>Apoio à Decisão & Ação</h3>
              <p class="step-desc">Interfaces especializadas para a tomada de decisão do CISO</p>
              <div class="deliverables-grid">
                <div class="deliv-item">
                  <strong>Dashboard Principal</strong>
                  <span>Postura global, dispersão e ranking priorizado</span>
                </div>
                <div class="deliv-item">
                  <strong>Simulador What-If</strong>
                  <span>Recálculo dinâmico, re-clusterização e cenários</span>
                </div>
                <div class="deliv-item">
                  <strong>Relatórios & Dossiê</strong>
                  <span>Explicabilidade transparente e plano de ação</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Metodologia e Integridade -->
          <div class="methodology-note">
            <div class="note-icon">ℹ</div>
            <div class="note-content">
              <h4>Nota de Integridade Científica & Metodológica</h4>
              <p>
                O SAD-Segurança utiliza um modelo determinístico explicável baseado em <strong>WSM (Weighted Sum Model)</strong>, 
                <strong>K-Means Clustering</strong> e <strong>Sistemas Baseados em Regras (Rule-Based Systems)</strong>, 
                alinhado aos frameworks NIST SP 800-30 e OWASP. O sistema não utiliza nem simula acurácia empírica artificial de classificadores caixa-preta.
              </p>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="modal-footer">
          <button class="primary-btn" (click)="closeModal()">Entendido e Fechar</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(10, 15, 29, 0.85);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      padding: 20px;
    }

    .modal-container {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 16px;
      width: 100%;
      max-width: 950px;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      padding: 24px;
      border-bottom: 1px solid #1e293b;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;

      .badge-tag {
        display: inline-block;
        padding: 2px 8px;
        background: rgba(99, 102, 241, 0.2);
        color: #818cf8;
        font-size: 0.75rem;
        font-weight: 700;
        border-radius: 4px;
        margin-bottom: 8px;
        text-transform: uppercase;
      }

      h2 {
        margin: 0;
        font-size: 1.35rem;
        color: #f8fafc;
        font-weight: 700;
      }

      p {
        margin: 4px 0 0;
        color: #94a3b8;
        font-size: 0.875rem;
      }

      .close-btn {
        background: transparent;
        border: none;
        color: #94a3b8;
        font-size: 1.25rem;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 6px;
        transition: all 0.2s;
        &:hover {
          color: #f8fafc;
          background: #1e293b;
        }
      }
    }

    .modal-body {
      padding: 24px;
    }

    .flow-steps-grid {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .flow-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 18px 20px;
      position: relative;
      transition: all 0.2s;

      &:hover {
        border-color: #6366f1;
      }

      .step-num {
        font-size: 0.7rem;
        font-weight: 800;
        letter-spacing: 0.05em;
        color: #6366f1;
        margin-bottom: 4px;
      }

      h3 {
        margin: 0;
        font-size: 1.1rem;
        color: #f1f5f9;
      }

      .step-desc {
        margin: 4px 0 12px;
        font-size: 0.85rem;
        color: #94a3b8;
      }

      .step-items {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 8px;
        font-size: 0.825rem;
        color: #cbd5e1;
      }

      .card-connector {
        position: absolute;
        bottom: -15px;
        left: 50%;
        transform: translateX(-50%);
        color: #6366f1;
        font-weight: bold;
        font-size: 1.1rem;
        z-index: 2;
        background: #0f172a;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid #334155;
      }
    }

    .step-5 .card-connector {
      display: none;
    }

    .sub-branches {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-top: 8px;

      .sub-branch {
        background: #0f172a;
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid #334155;

        strong {
          display: block;
          font-size: 0.825rem;
          color: #38bdf8;
          margin-bottom: 4px;
        }

        span {
          font-size: 0.75rem;
          color: #94a3b8;
        }
      }
    }

    .deliverables-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-top: 8px;

      .deliv-item {
        background: #0f172a;
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid #334155;

        strong {
          display: block;
          font-size: 0.85rem;
          color: #a78bfa;
          margin-bottom: 4px;
        }

        span {
          font-size: 0.75rem;
          color: #94a3b8;
        }
      }
    }

    .methodology-note {
      margin-top: 24px;
      background: rgba(56, 189, 248, 0.08);
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      gap: 14px;
      align-items: flex-start;

      .note-icon {
        background: #0284c7;
        color: white;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 0.85rem;
        flex-shrink: 0;
      }

      h4 {
        margin: 0 0 4px;
        font-size: 0.9rem;
        color: #38bdf8;
      }

      p {
        margin: 0;
        font-size: 0.825rem;
        color: #cbd5e1;
        line-height: 1.45;
      }
    }

    .modal-footer {
      padding: 16px 24px;
      border-top: 1px solid #1e293b;
      display: flex;
      justify-content: flex-end;

      .primary-btn {
        background: #4f46e5;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.2s;

        &:hover {
          background: #4338ca;
        }
      }
    }

    @media (max-width: 768px) {
      .sub-branches, .deliverables-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class FlowchartModalComponent {
  private readonly destroyRef = inject(DestroyRef);
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private _isOpen = false;

  isClosing = false;

  @Input()
  get isOpen(): boolean {
    return this._isOpen;
  }
  set isOpen(value: boolean) {
    if (value) {
      this.clearCloseTimer();
      this.isClosing = false;
    }
    this._isOpen = value;
  }

  @Output() close = new EventEmitter<void>();

  constructor() {
    this.destroyRef.onDestroy(() => this.clearCloseTimer());
  }

  closeModal(): void {
    if (!this._isOpen || this.isClosing) {
      return;
    }

    const reducedMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      this.close.emit();
      return;
    }

    this.isClosing = true;
    this.clearCloseTimer();
    this.closeTimer = setTimeout(() => {
      this.isClosing = false;
      this.closeTimer = null;
      this.close.emit();
    }, 150);
  }

  private clearCloseTimer(): void {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }
}
