import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BackendObservabilitySnapshot } from '../domain/observability.models';
import { ObservabilityApiGateway } from '../infrastructure/observability-api.gateway';

@Injectable({ providedIn: 'root' })
export class ObservabilityFacade {
  private readonly gateway = inject(ObservabilityApiGateway);

  readonly snapshot = signal<BackendObservabilitySnapshot | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async load(mandatorId?: string | null): Promise<void> {
    this.loading.set(true);
    try {
      const data = await firstValueFrom(this.gateway.getOverview(mandatorId));
      this.snapshot.set(data);
      this.error.set(null);
    } catch {
      this.error.set('Nao foi possivel carregar telemetria do backend (/api/v1/observability/overview).');
    } finally {
      this.loading.set(false);
    }
  }

  async reset(mandatorId?: string | null): Promise<void> {
    this.loading.set(true);
    try {
      const data = await firstValueFrom(this.gateway.reset(mandatorId));
      this.snapshot.set(data);
      this.error.set(null);
    } catch {
      this.error.set('Nao foi possivel resetar as metricas em memoria.');
    } finally {
      this.loading.set(false);
    }
  }
}
