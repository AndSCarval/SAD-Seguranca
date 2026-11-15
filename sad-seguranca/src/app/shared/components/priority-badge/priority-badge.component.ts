import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PriorityLevel } from '../../../core/models/application-risk.model';

@Component({
  selector: 'app-priority-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="badge" [ngClass]="getBadgeClass()">
      <span class="indicator-dot"></span>
      <span class="badge-text">{{ getLabel() }}</span>
    </span>
  `,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.025em;
      text-transform: uppercase;
      white-space: nowrap;
      transition: all 0.2s ease;
    }

    .indicator-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }

    .badge-p1 {
      background: rgba(239, 68, 68, 0.15);
      color: #f87171;
      border: 1px solid rgba(239, 68, 68, 0.4);
      .indicator-dot {
        background: #ef4444;
        box-shadow: 0 0 8px rgba(239, 68, 68, 0.8);
      }
    }

    .badge-p2 {
      background: rgba(249, 115, 22, 0.15);
      color: #fb923c;
      border: 1px solid rgba(249, 115, 22, 0.4);
      .indicator-dot {
        background: #f97316;
      }
    }

    .badge-p3 {
      background: rgba(234, 179, 8, 0.15);
      color: #facc15;
      border: 1px solid rgba(234, 179, 8, 0.4);
      .indicator-dot {
        background: #eab308;
      }
    }

    .badge-p4 {
      background: rgba(16, 185, 129, 0.15);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.4);
      .indicator-dot {
        background: #10b981;
      }
    }

    .badge-neutral {
      background: rgba(100, 116, 139, 0.15);
      color: #94a3b8;
      border: 1px solid rgba(100, 116, 139, 0.4);
      .indicator-dot {
        background: #64748b;
      }
    }
  `]
})
export class PriorityBadgeComponent {
  @Input({ required: true }) priority!: PriorityLevel | null;
  @Input() showShortLabel = false;

  getBadgeClass(): string {
    switch (this.priority) {
      case 'P1': return 'badge-p1';
      case 'P2': return 'badge-p2';
      case 'P3': return 'badge-p3';
      case 'P4': return 'badge-p4';
      default: return 'badge-neutral';
    }
  }

  getLabel(): string {
    if (!this.priority) return 'Não avaliada';
    if (this.showShortLabel) return this.priority;
    switch (this.priority) {
      case 'P1': return 'P1 - Crítica';
      case 'P2': return 'P2 - Alta';
      case 'P3': return 'P3 - Média';
      case 'P4': return 'P4 - Baixa';
      default: return 'Não avaliada';
    }
  }
}
