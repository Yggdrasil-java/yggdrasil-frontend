import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Mandator } from '../domain/mandator.model';
import { MandatorApiRepository } from '../infrastructure/mandator-api.repository';

@Injectable({ providedIn: 'root' })
export class MandatorFacade {
  private readonly repository = inject(MandatorApiRepository);

  readonly mandators = signal<Mandator[]>([]);
  readonly selectedMandatorId = signal<string | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly selectedMandator = computed(() =>
    this.mandators().find((m) => m.id === this.selectedMandatorId()) ?? null
  );

  async loadAll(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await firstValueFrom(this.repository.listAll());
      this.mandators.set(list);
      if (!this.selectedMandatorId() && list.length > 0) {
        this.selectedMandatorId.set(list[0].id);
      }
    } catch {
      this.error.set('Erro ao carregar mandators.');
    } finally {
      this.loading.set(false);
    }
  }

  select(mandatorId: string): void {
    this.selectedMandatorId.set(mandatorId);
  }

  async save(mandator: Mandator): Promise<void> {
    this.error.set(null);
    await firstValueFrom(this.repository.upsert(mandator));
    await this.loadAll();
    this.selectedMandatorId.set(mandator.id);
  }

  async remove(mandatorId: string): Promise<void> {
    this.error.set(null);
    await firstValueFrom(this.repository.delete(mandatorId));
    if (this.selectedMandatorId() === mandatorId) {
      this.selectedMandatorId.set(null);
    }
    await this.loadAll();
  }
}
