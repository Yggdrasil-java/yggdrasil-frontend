import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EngineMetadata, StorageStatus } from '../domain/metadata.models';

@Injectable({ providedIn: 'root' })
export class MetadataApiGateway {
  private readonly http = inject(HttpClient);

  loadEngineMetadata(): Observable<EngineMetadata> {
    return this.http.get<EngineMetadata>('/api/v1/metadata');
  }

  loadStorageStatus(): Observable<StorageStatus> {
    return this.http.get<StorageStatus>('/api/v1/system/storage');
  }

  purgeExpiredCache(): Observable<{ cacheProvider: string; purgedEntries: number }> {
    return this.http.post<{ cacheProvider: string; purgedEntries: number }>('/api/v1/system/cache/purge-expired', {});
  }
}
