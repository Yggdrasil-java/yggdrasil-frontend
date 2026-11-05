import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EngineMetadata, OperatorMetadata, StorageStatus } from '../domain/metadata.models';
import { MetadataApiGateway } from '../infrastructure/metadata-api.gateway';

@Injectable({ providedIn: 'root' })
export class MetadataFacade {
  private readonly gateway = inject(MetadataApiGateway);

  readonly metadata = signal<EngineMetadata | null>(null);
  readonly storageStatus = signal<StorageStatus | null>(null);
  readonly error = signal<string | null>(null);

  readonly operatorsByCode = computed(() => {
    const map = new Map<string, OperatorMetadata>();
    for (const op of this.metadata()?.operators ?? []) {
      map.set(op.code, op);
    }
    return map;
  });

  async bootstrap(): Promise<void> {
    try {
      const [meta, storage] = await Promise.all([
        firstValueFrom(this.gateway.loadEngineMetadata()),
        firstValueFrom(this.gateway.loadStorageStatus()),
      ]);
      this.metadata.set(meta);
      this.storageStatus.set(storage);
      this.error.set(null);
    } catch (err: any) {
      const detail = err?.error?.detail ?? err?.message;
      const status = err?.status ? ` (HTTP ${err.status})` : '';
      this.error.set(
        `Não foi possível conectar ao backend Yggdrasil (/api/v1/metadata)${status}${detail ? ': ' + detail : '.'}`
      );
    }
  }

  async refreshStorage(): Promise<void> {
    try {
      this.storageStatus.set(await firstValueFrom(this.gateway.loadStorageStatus()));
    } catch {
      // keep previous snapshot
    }
  }

  async purgeExpiredCache(): Promise<number> {
    const res = await firstValueFrom(this.gateway.purgeExpiredCache());
    await this.refreshStorage();
    return res.purgedEntries;
  }
}
