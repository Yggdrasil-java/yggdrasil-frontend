import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  EvaluationAuditDetail,
  EvaluationAuditEntry,
  EventPage,
  EventQuery,
  EventRecord,
  MandatorDecisionSummary,
} from '../domain/history.models';
import { EventHistoryApiRepository } from '../infrastructure/event-history-api.repository';

@Injectable({ providedIn: 'root' })
export class HistoryFacade {
  private readonly repository = inject(EventHistoryApiRepository);

  readonly searchPage = signal<EventPage | null>(null);
  readonly recentAudit = signal<EvaluationAuditEntry[]>([]);
  readonly selectedAuditDetail = signal<EvaluationAuditDetail | null>(null);
  readonly loadingDetail = signal(false);
  readonly summary = signal<MandatorDecisionSummary | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly feedback = signal<string | null>(null);

  async loadDashboard(mandatorId: string | null): Promise<void> {
    if (!mandatorId) {
      this.recentAudit.set([]);
      this.selectedAuditDetail.set(null);
      this.summary.set(null);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const [summary, audit] = await Promise.all([
        firstValueFrom(this.repository.summarizeDecisions(mandatorId)),
        firstValueFrom(this.repository.listRecentAudit(mandatorId, 25)),
      ]);
      this.summary.set(summary);
      this.recentAudit.set(audit);
    } catch {
      this.error.set('Erro ao carregar resumo de decisoes e auditoria.');
    } finally {
      this.loading.set(false);
    }
  }

  async search(mandatorId: string, query: EventQuery): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.feedback.set(null);
    try {
      const page = await firstValueFrom(this.repository.search(mandatorId, query));
      this.searchPage.set(page);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao executar pesquisa historica.');
    } finally {
      this.loading.set(false);
    }
  }

  async ingestBatch(mandatorId: string, events: EventRecord[]): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(this.repository.ingestBatch(mandatorId, events));
      this.feedback.set(`${response.recordedCount} eventos gravados no historico de ${response.mandatorId}.`);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao ingerir lote de eventos.');
    } finally {
      this.loading.set(false);
    }
  }

  async openAuditDetail(mandatorId: string, auditId: number): Promise<void> {
    this.loadingDetail.set(true);
    this.error.set(null);
    try {
      const detail = await firstValueFrom(this.repository.getAuditDetail(mandatorId, auditId));
      this.selectedAuditDetail.set(detail);
    } catch {
      this.error.set('Nao foi possivel carregar o trace BPMN desta avaliacao.');
    } finally {
      this.loadingDetail.set(false);
    }
  }

  closeAuditDetail(): void {
    this.selectedAuditDetail.set(null);
  }
}
