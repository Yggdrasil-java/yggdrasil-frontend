import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ReferenceList } from '../domain/reference-list.model';
import { ReferenceListApiRepository } from '../infrastructure/reference-list-api.repository';

@Injectable({ providedIn: 'root' })
export class MasterdataFacade {
  private readonly repository = inject(ReferenceListApiRepository);

  readonly mandatorLists = signal<ReferenceList[]>([]);
  readonly globalLists = signal<ReferenceList[]>([]);
  readonly error = signal<string | null>(null);

  async loadForMandator(mandatorId: string | null): Promise<void> {
    this.error.set(null);
    try {
      const globals = await firstValueFrom(this.repository.listGlobal());
      this.globalLists.set(globals);
      if (mandatorId) {
        this.mandatorLists.set(await firstValueFrom(this.repository.listByMandator(mandatorId)));
      } else {
        this.mandatorLists.set([]);
      }
    } catch {
      this.error.set('Erro ao carregar listas masterdata.');
    }
  }

  async save(mandatorId: string | null, list: ReferenceList): Promise<void> {
    await firstValueFrom(this.repository.upsert(mandatorId, list));
    await this.loadForMandator(mandatorId);
  }

  async remove(mandatorId: string | null, listName: string, currentMandatorId: string | null): Promise<void> {
    await firstValueFrom(this.repository.delete(mandatorId, listName));
    await this.loadForMandator(currentMandatorId);
  }
}
