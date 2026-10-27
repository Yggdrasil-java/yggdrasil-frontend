import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Mandator } from '../domain/mandator.model';

@Injectable({ providedIn: 'root' })
export class MandatorApiRepository {
  private readonly http = inject(HttpClient);

  listAll(): Observable<Mandator[]> {
    return this.http.get<Mandator[]>('/api/v1/mandators');
  }

  upsert(mandator: Mandator): Observable<Mandator> {
    return this.http.put<Mandator>(`/api/v1/mandators/${encodeURIComponent(mandator.id)}`, {
      name: mandator.name,
      description: mandator.description,
      active: mandator.active,
      dualControlEnabled: Boolean(mandator.dualControlEnabled),
    });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/mandators/${encodeURIComponent(id)}`);
  }
}
