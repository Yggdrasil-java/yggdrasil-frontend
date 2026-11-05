import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EvaluateEventRequest, EvaluationResult, TraceLevel } from '../domain/evaluation.models';
import { ModelRevision } from '../domain/revision.models';
import { DecisionApiRepository } from '../infrastructure/decision-api.repository';

export interface PlaygroundValidationIssue {
  path: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class PlaygroundFacade {
  private readonly repository = inject(DecisionApiRepository);

  readonly running = signal(false);
  readonly result = signal<EvaluationResult | null>(null);
  readonly error = signal<string | null>(null);
  readonly validationIssues = signal<PlaygroundValidationIssue[]>([]);

  async evaluateInlineSandbox(
    revision: ModelRevision,
    request: EvaluateEventRequest
  ): Promise<void> {
    this.running.set(true);
    this.clearErrors();
    try {
      const response = await firstValueFrom(
        this.repository.evaluateInlineSandbox(revision, request)
      );
      this.result.set(response);
    } catch (err: any) {
      this.applyError(err, 'Erro ao avaliar a regra inline no Sandbox.');
    } finally {
      this.running.set(false);
    }
  }

  async evaluatePlayground(
    mandatorId: string,
    revisionId: string,
    request: EvaluateEventRequest
  ): Promise<void> {
    this.running.set(true);
    this.clearErrors();
    try {
      const response = await firstValueFrom(
        this.repository.evaluatePlayground(mandatorId, revisionId, request)
      );
      this.result.set(response);
    } catch (err: any) {
      this.applyError(err, 'Erro ao executar avaliação no Playground.');
    } finally {
      this.running.set(false);
    }
  }

  async evaluateLive(
    mandatorId: string,
    modelKey: string,
    request: EvaluateEventRequest,
    recordEvent: boolean,
    traceLevel: TraceLevel = 'FULL'
  ): Promise<void> {
    this.running.set(true);
    this.clearErrors();
    try {
      const response = await firstValueFrom(
        this.repository.evaluateLive(mandatorId, modelKey, request, recordEvent, traceLevel)
      );
      this.result.set(response);
    } catch (err: any) {
      this.applyError(err, 'Erro ao executar avaliação no Champion ativo.');
    } finally {
      this.running.set(false);
    }
  }

  clearErrors(): void {
    this.error.set(null);
    this.validationIssues.set([]);
  }

  clear(): void {
    this.result.set(null);
    this.clearErrors();
  }

  private applyError(err: any, fallback: string): void {
    const rawDetail: string = err?.error?.detail ?? err?.message ?? fallback;
    const issues = Array.isArray(err?.error?.validationErrors)
      ? (err.error.validationErrors as PlaygroundValidationIssue[])
      : [];
    this.validationIssues.set(issues);

    const noChampionMatch = /No active CHAMPION found for mandator '([^']+)' and modelKey '([^']+)'/i.exec(rawDetail);
    if (noChampionMatch) {
      this.error.set(
        `Nenhum Champion ativo encontrado para "${noChampionMatch[2]}" no mandator "${noChampionMatch[1]}". Promova uma revisão no Catálogo, carregue o cenário PIX ou teste no modo Sandbox (Regra + JSON).`
      );
      return;
    }

    if (rawDetail.includes('JSON parse error') || rawDetail.includes('Cannot deserialize')) {
      this.error.set(`Erro de sintaxe/schema no JSON enviado: ${rawDetail}`);
      return;
    }

    this.error.set(rawDetail || fallback);
  }
}
