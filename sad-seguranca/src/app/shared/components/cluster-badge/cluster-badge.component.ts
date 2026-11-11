import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-cluster-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="cluster-tag" [ngClass]="getClusterClass()">
      <span class="cluster-icon">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="18" cy="5" r="3"></circle>
          <circle cx="6" cy="12" r="3"></circle>
          <circle cx="18" cy="19" r="3"></circle>
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
        </svg>
      </span>
      <span class="cluster-text">{{ getLabel() }}</span>
    </span>
  `,
  styles: [`
    .cluster-tag {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 600;
      white-space: nowrap;
    }

    .cluster-0 {
      background: rgba(239, 68, 68, 0.12);
      color: #fca5a5;
      border: 1px solid rgba(239, 68, 68, 0.3);
    }

    .cluster-1 {
      background: rgba(245, 158, 11, 0.12);
      color: #fcd34d;
      border: 1px solid rgba(245, 158, 11, 0.3);
    }

    .cluster-2 {
      background: rgba(16, 185, 129, 0.12);
      color: #6ee7b7;
      border: 1px solid rgba(16, 185, 129, 0.3);
    }
  `]
})
export class ClusterBadgeComponent {
  @Input({ required: true }) clusterId!: number;
  @Input() customLabel?: string;

  getClusterClass(): string {
    return `cluster-${this.clusterId}`;
  }

  getLabel(): string {
    if (this.customLabel) return this.customLabel;
    switch (this.clusterId) {
      case 0: return 'C1: Perimetral Crítico';
      case 1: return 'C2: Governança & LGPD';
      case 2: return 'C3: Operacional Estável';
      default: return `Cluster ${this.clusterId}`;
    }
  }
}
