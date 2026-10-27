import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ReferenceList } from '../domain/reference-list.model';

@Injectable({ providedIn: 'root' })
export class ReferenceListApiRepository {
  private readonly http = inject(HttpClient);

  listByMandator(mandatorId: string): Observable<ReferenceList[]> {
    return this.http.get<ReferenceList[]>(`/api/v1/mandators/${encodeURIComponent(mandatorId)}/lists`);
  }

  listGlobal(): Observable<ReferenceList[]> {
    return this.http.get<ReferenceList[]>('/api/v1/lists/global');
  }

  upsert(mandatorId: string | null, list: ReferenceList): Observable<ReferenceList> {
    const url = mandatorId
      ? `/api/v1/mandators/${encodeURIComponent(mandatorId)}/lists/${encodeURIComponent(list.name)}`
      : `/api/v1/lists/global/${encodeURIComponent(list.name)}`;
    return this.http.put<ReferenceList>(url, {
      description: list.description,
      caseInsensitive: list.caseInsensitive,
      entries: list.entries,
    });
  }

  delete(mandatorId: string | null, listName: string): Observable<void> {
    const url = mandatorId
      ? `/api/v1/mandators/${encodeURIComponent(mandatorId)}/lists/${encodeURIComponent(listName)}`
      : `/api/v1/lists/global/${encodeURIComponent(listName)}`;
    return this.http.delete<void>(url);
  }
}
