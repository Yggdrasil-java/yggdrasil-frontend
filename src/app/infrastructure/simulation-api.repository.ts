import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { RunSimulationRequest, SimulationReport } from '../domain/simulation.models';

@Injectable({ providedIn: 'root' })
export class SimulationApiRepository {
  private readonly http = inject(HttpClient);

  run(mandatorId: string, request: RunSimulationRequest): Observable<SimulationReport[]> {
    return this.http.post<SimulationReport[]>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/simulations`,
      request
    );
  }
}
