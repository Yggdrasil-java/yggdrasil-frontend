import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<ToastMessage[]>([]);

  show(kind: ToastKind, title: string, detail?: string, durationMs = 3600): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list.slice(-3), { id, kind, title, detail }]);
    setTimeout(() => this.dismiss(id), durationMs);
  }

  success(title: string, detail?: string): void {
    this.show('success', title, detail);
  }

  info(title: string, detail?: string): void {
    this.show('info', title, detail);
  }

  error(title: string, detail?: string): void {
    this.show('error', title, detail, 5000);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
