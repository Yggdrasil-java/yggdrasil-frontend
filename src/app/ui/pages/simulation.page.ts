import { Component, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MandatorFacade } from '../../application/mandator.facade';
import { AuthoringFacade } from '../../application/authoring.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { SimulationFacade } from '../../application/simulation.facade';
import { RunSimulationRequest } from '../../domain/simulation.models';
import { InfoTipComponent } from '../components/info-tip.component';

@Component({
  selector: 'ygg-simulation-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InfoTipComponent],
  template: `
    <div class="row" style="margin-bottom: 16px;">
      <div>
        <div class="row" style="gap: 8px;">
          <h2 style="margin: 0;">Simulação Champion vs. Challengers</h2>
          <ygg-info-tip term="simulation" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Reproduza eventos históricos em paralelo (Virtual Threads) em stores isolados para medir Catch Rate, FPR e matriz de transição.
        </p>
      </div>
    </div>

    @if (!mandatorFacade.selectedMandatorId()) {
      <div class="card" style="display: flex; flex-direction: column; gap: 10px;">
        <div style="font-weight: 700; font-size: 15px;">Selecione ou crie um Mandator na barra lateral para rodar simulações</div>
        <div class="muted" style="font-size: 13px;">
          As simulações em lote comparam o Champion atual contra Challengers sobre eventos reais salvos no histórico do Mandator.
        </div>
        <div class="row" style="gap: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="onboardingFacade.loading()"
            (click)="onboardingFacade.provisionPixDemoScenario()"
          >
            {{ onboardingFacade.loading() ? 'Provisionando...' : 'Provisionar Cenário PIX (1 Clique)' }}
          </button>
          <a routerLink="/mandators" class="btn">Gerenciar Mandators</a>
        </div>
      </div>
    } @else {
      <div class="card" style="margin-bottom: 16px;">
        <div class="grid-3" style="margin-bottom: 14px;">
          <div>
            <label class="muted">Revisão Champion (Baseline)</label>
            <select class="select" [(ngModel)]="championRevisionId">
              <option value="">Selecione o Champion...</option>
              @for (rev of authoringFacade.revisions(); track rev.id) {
                <option [value]="rev.id">{{ rev.key }} v{{ rev.version }} [{{ rev.status }}] — {{ rev.name }}</option>
              }
            </select>
          </div>

          <div>
            <label class="muted">Janela Histórica (dias)</label>
            <input class="input" type="number" [(ngModel)]="lookbackDays" min="1" max="365" />
          </div>

          <div>
            <label class="muted">Label Positiva / Decisões de Alerta</label>
            <div class="row">
              <input class="input mono" style="width: 110px;" [(ngModel)]="positiveLabel" placeholder="FRAUD" />
              <input class="input mono" style="flex: 1;" [(ngModel)]="alertDecisionsCsv" placeholder="DECLINE,REVIEW,CHALLENGE" />
            </div>
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <div class="muted" style="font-size: 12px; margin-bottom: 6px;">SELECIONE OS CHALLENGERS PARA COMPARAR</div>
          @if (authoringFacade.revisions().length < 2) {
            <div class="muted" style="font-size: 12.5px;">
              É necessário ter ao menos 2 revisões (ex.: Champion v1 e Challenger v2) para comparar impacto.
              <a routerLink="/models" style="color: var(--accent); font-weight: 600; margin-left: 4px;">Criar ou clonar em Modelos →</a>
            </div>
          } @else {
            <div class="row">
              @for (rev of authoringFacade.revisions(); track rev.id) {
                @if (rev.id !== championRevisionId) {
                  <label class="challenger-chip">
                    <input
                      type="checkbox"
                      [checked]="selectedChallengerIds.has(rev.id)"
                      (change)="toggleChallenger(rev.id)"
                    />
                    <span class="mono">{{ rev.key }} v{{ rev.version }}</span>
                    <span class="badge" [ngClass]="statusBadgeClass(rev.status)">{{ rev.status }}</span>
                  </label>
                }
              }
            </div>
          }
        </div>

        @if (validationMessage) {
          <div class="alert-error" style="margin-bottom: 10px;">{{ validationMessage }}</div>
        }
        @if (simulationFacade.error()) {
          <div class="alert-error" style="margin-bottom: 10px;">{{ simulationFacade.error() }}</div>
        }

        <div class="row">
          <button
            class="btn btn-primary"
            type="button"
            [disabled]="simulationFacade.running()"
            (click)="run()"
          >
            {{ simulationFacade.running() ? 'Simulando em paralelo...' : 'Executar Simulação' }}
          </button>
          <button class="btn" type="button" (click)="simulationFacade.clear()">Limpar Relatórios</button>
        </div>
      </div>

      @for (report of simulationFacade.reports(); track report.challenger.revisionId) {
        <div class="card" style="margin-bottom: 16px;">
          <div class="row" style="margin-bottom: 14px;">
            <div>
              <strong>
                Champion v{{ report.champion.revisionVersion }}
                <span class="muted">vs</span>
                Challenger v{{ report.challenger.revisionVersion }}
              </strong>
              <div class="muted mono" style="font-size: 12px;">
                {{ report.champion.revisionId }} -> {{ report.challenger.revisionId }}
              </div>
            </div>
            <span class="spacer"></span>
            <span class="badge badge-info mono">{{ report.totalEvents }} eventos</span>
            <span class="badge badge-challenger mono">{{ report.changedEventCount }} mudancas</span>
            <span class="badge badge-archived mono">{{ report.durationMicros }} us</span>
          </div>

          <!-- Confusion Metrics Comparison -->
          @if (report.champion.confusionMetrics && report.challenger.confusionMetrics) {
            <div class="grid-3" style="margin-bottom: 14px;">
              <div class="metric-box">
                <div class="row" style="gap: 6px;">
                  <div class="muted" style="font-size: 12px;">CATCH RATE (RECALL)</div>
                  <ygg-info-tip term="catchRate" />
                </div>
                <div class="mono" style="font-size: 18px; margin-top: 4px;">
                  {{ (report.champion.confusionMetrics.catchRate * 100) | number:'1.1-1' }}%
                  ->
                  <strong style="color: var(--accent);">
                    {{ (report.challenger.confusionMetrics.catchRate * 100) | number:'1.1-1' }}%
                  </strong>
                </div>
              </div>

              <div class="metric-box">
                <div class="muted" style="font-size: 12px;">FALSE POSITIVE RATE</div>
                <div class="mono" style="font-size: 18px; margin-top: 4px;">
                  {{ (report.champion.confusionMetrics.falsePositiveRate * 100) | number:'1.1-1' }}%
                  ->
                  <strong style="color: var(--warning);">
                    {{ (report.challenger.confusionMetrics.falsePositiveRate * 100) | number:'1.1-1' }}%
                  </strong>
                </div>
              </div>

              <div class="metric-box">
                <div class="muted" style="font-size: 12px;">PRECISION</div>
                <div class="mono" style="font-size: 18px; margin-top: 4px;">
                  {{ (report.champion.confusionMetrics.precision * 100) | number:'1.1-1' }}%
                  ->
                  <strong style="color: var(--info);">
                    {{ (report.challenger.confusionMetrics.precision * 100) | number:'1.1-1' }}%
                  </strong>
                </div>
              </div>
            </div>
          }

          <!-- Transition Matrix -->
          <div style="margin-bottom: 14px;">
            <div class="muted" style="font-size: 12px; margin-bottom: 6px;">MATRIZ DE TRANSIÇÃO (CHAMPION -&gt; CHALLENGER)</div>
            <div class="row">
              @for (fromEntry of transitionEntries(report.decisionTransitions); track fromEntry[0]) {
                @for (toEntry of countEntries(fromEntry[1]); track toEntry[0]) {
                  <span class="badge" [class.badge-challenger]="fromEntry[0] !== toEntry[0]" [class.badge-archived]="fromEntry[0] === toEntry[0]">
                    {{ fromEntry[0] }} -> {{ toEntry[0] }}: {{ toEntry[1] }}
                  </span>
                }
              }
            </div>
          </div>

          <!-- Sample Event Diffs -->
          @if (report.changedSamples.length > 0) {
            <div>
              <div class="muted" style="font-size: 12px; margin-bottom: 6px;">
                AMOSTRA DE EVENTOS COM MUDANCA DE DECISAO ({{ report.changedSamples.length }})
              </div>
              <table class="table">
                <thead>
                  <tr>
                    <th>Event ID</th>
                    <th>Label</th>
                    <th>Champion</th>
                    <th>Challenger</th>
                    <th>Score (Champ -> Chall)</th>
                  </tr>
                </thead>
                <tbody>
                  @for (diff of report.changedSamples; track diff.eventId) {
                    <tr>
                      <td class="mono">{{ diff.eventId }}</td>
                      <td class="mono">{{ diff.actualLabel ?? '-' }}</td>
                      <td><span class="badge badge-archived">{{ diff.championDecision ?? 'NONE' }}</span></td>
                      <td><span class="badge badge-challenger">{{ diff.challengerDecision ?? 'NONE' }}</span></td>
                      <td class="mono">
                        {{ diff.championScore | number:'1.0-1' }} -> {{ diff.challengerScore | number:'1.0-1' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      }
    }
  `,
  styles: [`
    .challenger-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      cursor: pointer;
    }
    .metric-box {
      padding: 12px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
  `],
})
export class SimulationPage {
  readonly mandatorFacade = inject(MandatorFacade);
  readonly authoringFacade = inject(AuthoringFacade);
  readonly simulationFacade = inject(SimulationFacade);
  readonly onboardingFacade = inject(OnboardingFacade);

  championRevisionId = '';
  selectedChallengerIds = new Set<string>();
  lookbackDays = 90;
  positiveLabel = 'FRAUD';
  alertDecisionsCsv = 'DECLINE,REVIEW,CHALLENGE';
  validationMessage: string | null = null;

  constructor() {
    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      this.championRevisionId = '';
      this.selectedChallengerIds = new Set<string>();
      if (mandatorId) {
        void this.authoringFacade.loadRevisions(mandatorId);
      }
    });

    effect(() => {
      const revs = this.authoringFacade.revisions();
      if (revs.length === 0) return;

      const stillValidChampion = revs.some((r) => r.id === this.championRevisionId);
      if (!stillValidChampion) {
        const champ = revs.find((r) => r.status === 'CHAMPION') ?? revs[0];
        this.championRevisionId = champ.id;
      }

      if (this.selectedChallengerIds.size === 0) {
        const challengers = revs.filter(
          (r) => r.id !== this.championRevisionId && r.status === 'CHALLENGER'
        );
        const fallback = challengers.length > 0
          ? challengers
          : revs.filter((r) => r.id !== this.championRevisionId).slice(0, 1);
        for (const rev of fallback) {
          this.selectedChallengerIds.add(rev.id);
        }
      }
    });
  }

  toggleChallenger(revisionId: string): void {
    if (this.selectedChallengerIds.has(revisionId)) {
      this.selectedChallengerIds.delete(revisionId);
    } else {
      this.selectedChallengerIds.add(revisionId);
    }
  }

  async run(): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;

    this.validationMessage = null;
    if (!this.championRevisionId) {
      this.validationMessage = 'Selecione uma revisao Champion como baseline.';
      return;
    }
    const challengerIds = Array.from(this.selectedChallengerIds).filter((id) => id !== this.championRevisionId);
    if (challengerIds.length === 0) {
      this.validationMessage = 'Selecione ao menos um Challenger para comparar.';
      return;
    }

    const now = new Date();
    const from = new Date(now.getTime() - this.lookbackDays * 86_400_000);
    const alertDecisions = this.alertDecisionsCsv
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const request: RunSimulationRequest = {
      championRevisionId: this.championRevisionId,
      challengerRevisionIds: challengerIds,
      config: {
        positiveLabel: this.positiveLabel.trim() || null,
        alertDecisions,
        maxChangedSamples: 25,
      },
      historyQuery: {
        mandatorId,
        fromInclusive: from.toISOString(),
        toInclusive: now.toISOString(),
        sortDirection: 'ASCENDING',
        offset: 0,
        limit: 5000,
      },
    };

    await this.simulationFacade.run(mandatorId, request);
  }

  transitionEntries(map: Record<string, Record<string, number>>): [string, Record<string, number>][] {
    return Object.entries(map ?? {});
  }

  countEntries(map: Record<string, number>): [string, number][] {
    return Object.entries(map ?? {});
  }

  statusBadgeClass(status: string): string {
    if (status === 'CHAMPION') return 'badge-champion';
    if (status === 'CHALLENGER') return 'badge-challenger';
    return 'badge-archived';
  }
}
