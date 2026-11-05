import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  GovernanceAuditEntry,
  ModelRevision,
  PromotionRequest,
  ValidationResult,
} from '../domain/revision.models';
import { PreGoLiveDiffResponse, RevisionDiffReport } from '../domain/revision-diff.models';
import { ModelRevisionApiRepository } from '../infrastructure/model-revision-api.repository';

@Injectable({ providedIn: 'root' })
export class AuthoringFacade {
  private readonly repository = inject(ModelRevisionApiRepository);

  readonly revisions = signal<ModelRevision[]>([]);
  readonly governanceAudit = signal<GovernanceAuditEntry[]>([]);
  readonly promotionRequests = signal<PromotionRequest[]>([]);
  readonly selectedRevision = signal<ModelRevision | null>(null);
  readonly validationResult = signal<ValidationResult | null>(null);
  readonly diffReport = signal<RevisionDiffReport | null>(null);
  readonly preGoLiveReview = signal<PreGoLiveDiffResponse | null>(null);
  readonly loadingDiff = signal(false);
  readonly feedback = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  async loadRevisions(mandatorId: string | null): Promise<void> {
    this.error.set(null);
    if (!mandatorId) {
      this.revisions.set([]);
      this.governanceAudit.set([]);
      this.promotionRequests.set([]);
      this.selectedRevision.set(null);
      return;
    }
    try {
      const [list, audit, requests] = await Promise.all([
        firstValueFrom(this.repository.list(mandatorId)),
        firstValueFrom(this.repository.listGovernanceAudit(mandatorId, 50)),
        firstValueFrom(this.repository.listPromotionRequests(mandatorId, 50)),
      ]);
      this.revisions.set(list);
      this.governanceAudit.set(audit);
      this.promotionRequests.set(requests);
      const current = this.selectedRevision();
      if (current) {
        const refreshed = list.find((r) => r.id === current.id) ?? list[0] ?? null;
        this.selectedRevision.set(refreshed ? structuredClone(refreshed) : null);
      } else if (list.length > 0) {
        this.selectedRevision.set(structuredClone(list[0]));
      }
    } catch {
      this.error.set('Erro ao carregar revisões.');
    }
  }

  selectRevision(revision: ModelRevision): void {
    this.selectedRevision.set(structuredClone(revision));
    this.validationResult.set(null);
    this.diffReport.set(null);
    this.preGoLiveReview.set(null);
    this.feedback.set(null);
    this.error.set(null);
  }

  async createChallenger(mandatorId: string, draft: ModelRevision): Promise<void> {
    this.error.set(null);
    const created = await firstValueFrom(this.repository.createChallenger(mandatorId, draft));
    await this.loadRevisions(mandatorId);
    this.selectRevision(created);
    this.feedback.set(`Challenger ${created.id} (v${created.version}) criado.`);
  }

  async saveSelected(): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.error.set(null);
    const saved = await firstValueFrom(this.repository.updateChallenger(rev.mandatorId, rev.id, rev));
    await this.loadRevisions(rev.mandatorId);
    this.selectRevision(saved);
    this.feedback.set(`Challenger ${saved.id} salvo.`);
  }

  async cloneSelected(): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.error.set(null);
    const cloned = await firstValueFrom(this.repository.clone(rev.mandatorId, rev.id));
    await this.loadRevisions(rev.mandatorId);
    this.selectRevision(cloned);
    this.feedback.set(`Clonado para novo Challenger ${cloned.id} (v${cloned.version}).`);
  }

  async validateSelected(): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    const result = await firstValueFrom(this.repository.validate(rev.mandatorId, rev.id));
    this.validationResult.set(result);
  }

  async compareWithBase(baseRevisionId: string): Promise<void> {
    const target = this.selectedRevision();
    if (!target || !baseRevisionId) return;
    this.loadingDiff.set(true);
    this.error.set(null);
    try {
      const report = await firstValueFrom(
        this.repository.compareRevisions(target.mandatorId, baseRevisionId, target.id)
      );
      this.diffReport.set(report);
    } catch {
      this.error.set('Erro ao gerar comparativo entre revisoes.');
    } finally {
      this.loadingDiff.set(false);
    }
  }

  async openPreGoLiveReview(): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.loadingDiff.set(true);
    this.error.set(null);
    try {
      const review = await firstValueFrom(this.repository.preGoLiveDiff(rev.mandatorId, rev.id));
      this.preGoLiveReview.set(review);
      this.validationResult.set(review.validationResult);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao gerar relatorio Pre-Go-Live.');
    } finally {
      this.loadingDiff.set(false);
    }
  }

  closePreGoLiveReview(): void {
    this.preGoLiveReview.set(null);
  }

  async promoteSelected(): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.error.set(null);
    try {
      const result = await firstValueFrom(this.repository.promote(rev.mandatorId, rev.id));
      this.preGoLiveReview.set(null);
      await this.loadRevisions(rev.mandatorId);
      this.selectRevision(result.newChampion);
      this.feedback.set(`Promovido para CHAMPION ativo: ${result.newChampion.id} (v${result.newChampion.version}).`);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Falha ao promover Challenger. Valide antes de promover.');
    }
  }

  async requestPromotionSelected(comment?: string): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.error.set(null);
    try {
      const req = await firstValueFrom(this.repository.requestPromotion(rev.mandatorId, rev.id, comment));
      this.preGoLiveReview.set(null);
      await this.loadRevisions(rev.mandatorId);
      this.feedback.set(`Promocao solicitada por ${req.requestedBy}. Aguardando aprovacao 4-olhos.`);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Falha ao solicitar promocao.');
    }
  }

  async approvePromotionSelected(comment?: string): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.error.set(null);
    try {
      const result = await firstValueFrom(this.repository.approvePromotion(rev.mandatorId, rev.id, comment));
      this.preGoLiveReview.set(null);
      await this.loadRevisions(rev.mandatorId);
      this.selectRevision(result.newChampion);
      this.feedback.set(`Promocao aprovada (4-olhos): novo CHAMPION ${result.newChampion.id} (v${result.newChampion.version}).`);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Falha ao aprovar promocao.');
    }
  }

  async rejectPromotionSelected(comment?: string): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    this.error.set(null);
    try {
      const req = await firstValueFrom(this.repository.rejectPromotion(rev.mandatorId, rev.id, comment));
      await this.loadRevisions(rev.mandatorId);
      this.feedback.set(`Promocao rejeitada por ${req.reviewedBy}. Revisao voltou para CHALLENGER.`);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Falha ao rejeitar promocao.');
    }
  }

  async rollbackSelected(): Promise<void> {
    const rev = this.selectedRevision();
    if (!rev) return;
    const result = await firstValueFrom(this.repository.rollback(rev.mandatorId, rev.id));
    await this.loadRevisions(rev.mandatorId);
    this.selectRevision(result.newChampion);
    this.feedback.set(`Rollback concluído: novo Champion ${result.newChampion.id} (v${result.newChampion.version}).`);
  }
}
