import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../application/toast.service';

@Component({
  selector: 'ygg-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="toast-item"
          [class.toast-success]="toast.kind === 'success'"
          [class.toast-info]="toast.kind === 'info'"
          [class.toast-warning]="toast.kind === 'warning'"
          [class.toast-error]="toast.kind === 'error'"
          (click)="toastService.dismiss(toast.id)"
        >
          <div class="toast-title">{{ toast.title }}</div>
          @if (toast.detail) {
            <div class="toast-detail">{{ toast.detail }}</div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 9000;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: 360px;
    }
    .toast-item {
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-float);
      cursor: pointer;
      animation: toastIn 0.2s ease;
    }
    .toast-success { border-left: 4px solid var(--success); }
    .toast-info { border-left: 4px solid var(--info); }
    .toast-warning { border-left: 4px solid var(--warning); }
    .toast-error { border-left: 4px solid var(--danger); }
    .toast-title { font-family: var(--font-display); font-weight: 600; font-size: 13px; color: var(--text-primary); }
    .toast-detail { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
    @keyframes toastIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `],
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}
