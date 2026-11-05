import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RunSimulationRequest, SimulationReport } from '../domain/simulation.models';
import { SimulationApiRepository } from '../infrastructure/simulation-api.repository';

@Injectable({ providedIn: 'root' })
export class SimulationFacade {
  private readonly repository = inject(SimulationApiRepository);

  readonly running = signal(false);
  readonly reports = signal<SimulationReport[]>([]);
  readonly error = signal<string | null>(null);

  async run(mandatorId: string, request: RunSimulationRequest): Promise<void> {
    this.running.set(true);
    this.error.set(null);
    try {
      const results = await firstValueFrom(this.repository.run(mandatorId, request));
      this.reports.set(results);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao executar simulacao Champion vs Challengers.');
    } finally {
      this.running.set(false);
    }
  }

  clear(): void {
    this.reports.set([]);
    this.error.set(null);
  }
}
