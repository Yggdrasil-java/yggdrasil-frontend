import { Component, OnDestroy, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MetadataFacade } from '../../application/metadata.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { BpmnExecutionFlowComponent } from '../components/bpmn-execution-flow.component';
import { HistoryFacade } from '../../application/history.facade';
import { ObservabilityFacade } from '../../application/observability.facade';
import { ThroughputLatencyChartComponent } from '../components/throughput-latency-chart.component';
import { InfoTipComponent } from '../components/info-tip.component';
import { TranslatePipe } from '../components/translate.pipe';

@Component({
  selector: 'ygg-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BpmnExecutionFlowComponent, ThroughputLatencyChartComponent, InfoTipComponent, TranslatePipe],
  template: `
    <!-- Header Bar -->
    <div class="row" style="margin-bottom: 16px;">
      <div>
        <div class="row" style="gap: 10px;">
          <h2 style="margin: 0;">{{ 'dashboard.title' | t }}</h2>
          @if (observabilityFacade.snapshot(); as obs) {
            <span class="badge badge-champion mono"><span class="live-pulse"></span> {{ obs.status }} · Java {{ obs.jvm.javaVersion }}</span>
            <span class="badge badge-info mono">Uptime {{ formatUptime(obs.jvm.uptimeSeconds) }}</span>
          }
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          {{ 'dashboard.subtitle' | t }}
        </p>
      </div>
      <span class="spacer"></span>
      <label class="row auto-refresh-toggle">
        <input type="checkbox" [ngModel]="autoRefresh()" (ngModelChange)="toggleAutoRefresh($event)" />
        <span>{{ 'dashboard.autoRefresh' | t }}</span>
      </label>
      <a class="btn" href="/swagger-ui.html" target="_blank" rel="noopener">Swagger API</a>
      <a class="btn" href="http://localhost:3000" target="_blank" rel="noopener">Grafana (LGTM)</a>
      <div class="row" style="gap: 4px;">
        <a class="btn" href="/actuator/prometheus" target="_blank" rel="noopener">Métricas Raw</a>
        <ygg-info-tip term="prometheusScrape" align="right" />
      </div>
      <button class="btn" type="button" (click)="resetMetrics()">{{ 'dashboard.resetWindow' | t }}</button>
      <button class="btn btn-primary" type="button" (click)="refreshAll()">{{ 'dashboard.refresh' | t }}</button>
    </div>

    @if (observabilityFacade.error()) {
      <div class="alert-error" style="margin-bottom: 14px;">{{ observabilityFacade.error() }}</div>
    }

    @if (mandatorFacade.mandators().length === 0) {
      <div class="onboarding-banner" style="margin-bottom: 16px;">
        <div class="row" style="justify-content: space-between; gap: 16px;">
          <div>
            <div class="row" style="gap: 8px; margin-bottom: 6px;">
              <span class="badge badge-champion">QUICKSTART</span>
              <strong>{{ 'dashboard.quickstartTitle' | t }}</strong>
            </div>
            <p class="muted" style="margin: 0; max-width: 700px;">
              {{ 'dashboard.quickstartDesc' | t }}
            </p>
          </div>
          <div class="row" style="gap: 8px;">
            <a class="btn" routerLink="/docs">{{ 'dashboard.viewDocs' | t }}</a>
            <button
              class="btn btn-primary"
              type="button"
              [disabled]="onboardingFacade.loading()"
              (click)="provisionDemo()"
            >
              {{ (onboardingFacade.loading() ? 'dashboard.provisioning' : 'dashboard.loadPixDemo') | t }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (!observabilityFacade.snapshot() && !observabilityFacade.error()) {
      <div class="kpi-row">
        <div class="skeleton" style="height: 112px;"></div>
        <div class="skeleton" style="height: 112px;"></div>
        <div class="skeleton" style="height: 112px;"></div>
        <div class="skeleton" style="height: 112px;"></div>
      </div>
    }

    @if (observabilityFacade.snapshot(); as obs) {
      <!-- Row 1: Primary Backend KPIs -->
      <div class="kpi-row">
        <!-- Throughput & Error Rate -->
        <div class="card">
          <div class="muted kpi-label">{{ 'dashboard.kpi.throughput' | t }}</div>
          <div class="mono kpi-value">{{ obs.totalEvaluations | number }}</div>
          <div class="row" style="margin-top: 6px; font-size: 12px;">
            <span class="badge badge-champion mono">{{ obs.evaluationsPerMinute | number:'1.1-1' }}/min</span>
            <span class="badge badge-challenger mono">{{ obs.totalAlerts }} alertas</span>
            @if (obs.totalErrors > 0) {
              <span class="badge badge-danger mono">{{ obs.totalErrors }} erros ({{ obs.errorRatePercent | number:'1.1-1' }}%)</span>
            } @else {
              <span class="muted mono">0 erros</span>
            }
          </div>
        </div>

        <!-- Latency Percentiles -->
        <div class="card">
          <div class="muted kpi-label">LATENCIA DO MOTOR (MICROSSEGUNDOS)</div>
          <div class="mono kpi-value" style="color: var(--info);">
            p95: {{ obs.globalLatency.p95Micros | number:'1.0-0' }} us
          </div>
          <div class="row" style="margin-top: 6px; font-size: 12px;">
            <span class="muted mono">p50: <strong>{{ obs.globalLatency.p50Micros | number:'1.0-0' }}</strong></span>
            <span class="muted mono">p99: <strong style="color: var(--warning);">{{ obs.globalLatency.p99Micros | number:'1.0-0' }}</strong></span>
            <span class="muted mono">max: {{ obs.globalLatency.maximumMicros | number:'1.0-0' }}</span>
          </div>
        </div>

        <!-- JVM Heap & CPU -->
        <div class="card">
          <div class="row" style="justify-content: space-between;">
            <span class="muted kpi-label">JVM HEAP &amp; CPU</span>
            <span class="mono" style="font-size: 12px;">{{ obs.jvm.heapUsagePercent | number:'1.0-1' }}%</span>
          </div>
          <div class="mono" style="font-size: 18px; font-weight: 700; margin-top: 4px;">
            {{ obs.jvm.heapUsedMegabytes | number:'1.0-0' }} / {{ obs.jvm.heapMaximumMegabytes | number:'1.0-0' }} MB
          </div>
          <div class="progress-track" style="margin: 8px 0;">
            <div
              class="progress-fill"
              [style.width.%]="clampPercent(obs.jvm.heapUsagePercent)"
              [class.fill-warn]="obs.jvm.heapUsagePercent >= 70 && obs.jvm.heapUsagePercent < 85"
              [class.fill-danger]="obs.jvm.heapUsagePercent >= 85"
            ></div>
          </div>
          <div class="muted mono" style="font-size: 11.5px;">
            CPU proc: {{ formatCpu(obs.jvm.processCpuLoadPercent) }} · GC: {{ obs.jvm.garbageCollectionCount }} ({{ obs.jvm.garbageCollectionTimeMillis }} ms)
          </div>
        </div>

        <!-- Storage & Cache L1/L2 -->
        <div class="card">
          <div class="row" style="justify-content: space-between;">
            <span class="muted kpi-label">STORAGE &amp; CACHE L1/L2</span>
            <span class="badge badge-champion mono">{{ obs.databaseProvider }} / {{ obs.cacheProvider }}</span>
          </div>
          <div class="mono" style="font-size: 18px; font-weight: 700; margin-top: 4px;">
            Hit Ratio: {{ (obs.cacheStatistics.hitRatio * 100) | number:'1.1-1' }}%
          </div>
          <div class="progress-track" style="margin: 8px 0;">
            <div class="progress-fill fill-info" [style.width.%]="clampPercent(obs.cacheStatistics.hitRatio * 100)"></div>
          </div>
          <div class="row" style="font-size: 11.5px;">
            <span class="muted mono">L1: {{ obs.loadedChampionsInL1 }} champ · L2: {{ obs.cacheStatistics.entryCount }}</span>
            <span class="spacer"></span>
            <button class="btn btn-xs" type="button" (click)="purgeCache()">Purgar</button>
          </div>
          @if (purgeMessage) {
            <div class="muted" style="font-size: 11px; margin-top: 4px;">{{ purgeMessage }}</div>
          }
        </div>
      </div>

      <!-- Row 1.5: Onda 3 Scale, SLA < 1s, Redis Replication, Shadow Challenger & Webhook Outbox -->
      @if (obs.scale; as scale) {
        <div class="kpi-row">
          <div class="card">
            <div class="row" style="justify-content: space-between;">
              <span class="muted kpi-label">{{ 'dashboard.kpi.sla' | t:{ ms: scale.slaMaxEvaluationMillis } }}</span>
              <span class="badge" [class.badge-champion]="scale.slaBreachCount === 0" [class.badge-danger]="scale.slaBreachCount > 0">
                {{ scale.slaBreachCount === 0 ? 'WITHIN SLA' : scale.slaBreachCount + ' BREACHES' }}
              </span>
            </div>
            <div class="mono" style="font-size: 16px; font-weight: 700; margin-top: 6px;">
              Write-Behind: {{ scale.asyncWriteBehindEnabled ? 'ASYNC' : 'SYNC' }}
            </div>
            <div class="muted mono" style="font-size: 11.5px; margin-top: 4px;">
              Filas pendentes: {{ scale.pendingEventArchiveWrites }} evt · {{ scale.pendingAuditWrites }} audit
            </div>
          </div>

          <div class="card">
            <div class="row" style="justify-content: space-between;">
              <span class="muted kpi-label">REDIS STREAMS CLUSTER</span>
              <span class="badge" [class.badge-champion]="scale.redisEventReplicationActive" [class.badge-archived]="!scale.redisEventReplicationActive">
                {{ scale.redisEventReplicationActive ? 'ATIVO' : 'SINGLE-NODE' }}
              </span>
            </div>
            <div class="mono" style="font-size: 16px; font-weight: 700; margin-top: 6px;">
              Pub: {{ scale.replicatedEventsPublished }} · Recv: {{ scale.replicatedEventsReceived }}
            </div>
            <div class="muted mono" style="font-size: 11.5px; margin-top: 4px;">
              Fallback backpressure: {{ scale.writeBehindBackpressureFallbacks }}
            </div>
          </div>

          <div class="card">
            <div class="row" style="justify-content: space-between;">
              <span class="muted kpi-label">LIVE SHADOW CHALLENGER</span>
              <span class="badge" [class.badge-challenger]="scale.shadowDivergencesTotal > 0" [class.badge-info]="scale.shadowDivergencesTotal === 0">
                {{ scale.shadowDivergenceRatePercent | number:'1.1-1' }}% div
              </span>
            </div>
            <div class="mono" style="font-size: 16px; font-weight: 700; margin-top: 6px;">
              {{ scale.shadowEvaluationsTotal }} avaliações
            </div>
            <div class="muted mono" style="font-size: 11.5px; margin-top: 4px;">
              Divergências Champion vs Challenger: {{ scale.shadowDivergencesTotal }}
            </div>
          </div>

          <div class="card">
            <div class="row" style="justify-content: space-between;">
              <span class="muted kpi-label">WEBHOOK OUTBOX</span>
              <span class="badge" [class.badge-danger]="scale.webhookDeadLetterCount > 0" [class.badge-champion]="scale.webhookDeadLetterCount === 0">
                DLQ: {{ scale.webhookDeadLetterCount }}
              </span>
            </div>
            <div class="mono" style="font-size: 16px; font-weight: 700; margin-top: 6px;">
              {{ scale.webhookDeliveriesTotal }} entregues
            </div>
            <div class="muted mono" style="font-size: 11.5px; margin-top: 4px;">
              Pendentes na fila: {{ scale.webhookPendingOutboxCount }}
            </div>
          </div>
        </div>
      }

      <!-- Row 2: Timeline Chart + Decision Breakdown & Runtime Specs -->
      <div class="dashboard-main-grid" style="margin-bottom: 16px;">
        <div class="card">
          <ygg-throughput-latency-chart [buckets]="obs.timeline" />
        </div>

        <div class="card" style="display: flex; flex-direction: column; gap: 14px;">
          <div>
            <div class="muted kpi-label" style="margin-bottom: 8px;">DECISÕES (JANELA ATIVA)</div>
            @if (decisionEntries(obs.decisionCounts).length === 0) {
              <div class="muted" style="font-size: 12.5px;">Aguardando avaliações em tempo real...</div>
            } @else {
              @for (entry of decisionEntries(obs.decisionCounts); track entry[0]) {
                <div style="margin-bottom: 8px;">
                  <div class="row" style="font-size: 12px; margin-bottom: 3px;">
                    <span class="badge" [ngClass]="decisionBadgeClass(entry[0])">{{ entry[0] }}</span>
                    <span class="spacer"></span>
                    <span class="mono">{{ entry[1] }} ({{ decisionPercent(entry[1], obs.totalEvaluations) | number:'1.0-1' }}%)</span>
                  </div>
                  <div class="progress-track">
                    <div
                      class="progress-fill"
                      [ngClass]="decisionFillClass(entry[0])"
                      [style.width.%]="decisionPercent(entry[1], obs.totalEvaluations)"
                    ></div>
                  </div>
                </div>
              }
            }
          </div>

          <div class="runtime-specs">
            <div class="muted kpi-label" style="margin-bottom: 6px;">RUNTIME DO CONTAINER</div>
            <div class="spec-row"><span class="muted">Virtual Threads</span><strong class="mono" style="color: var(--accent);">ENABLED</strong></div>
            <div class="spec-row"><span class="muted">Platform / Daemon Threads</span><span class="mono">{{ obs.jvm.liveThreadCount }} / {{ obs.jvm.daemonThreadCount }}</span></div>
            <div class="spec-row"><span class="muted">Non-Heap Memory</span><span class="mono">{{ obs.jvm.nonHeapUsedMegabytes | number:'1.0-1' }} MB</span></div>
            <div class="spec-row"><span class="muted">CPU Cores / System Load</span><span class="mono">{{ obs.jvm.availableProcessors }} · {{ formatCpu(obs.jvm.systemCpuLoadPercent) }}</span></div>
            <div class="spec-row"><span class="muted">Politica Trace BPMN</span><span class="badge badge-info mono">{{ obs.auditTracePolicy }}</span></div>
            <div class="spec-row"><span class="muted">Cache Ops (hits/misses/puts)</span><span class="mono">{{ obs.cacheStatistics.hits }} / {{ obs.cacheStatistics.misses }} / {{ obs.cacheStatistics.puts }}</span></div>
          </div>
        </div>
      </div>

      <!-- Row 3: Top Rules Performance & Per-Mandator Health -->
      <div class="grid-2" style="margin-bottom: 16px;">
        <div class="card">
          <div class="row" style="margin-bottom: 10px;">
            <strong>Top Regras (Disparos &amp; Latencia)</strong>
            <span class="spacer"></span>
            <span class="muted" style="font-size: 12px;">
              {{ mandatorFacade.selectedMandatorId() ? 'Filtro: ' + mandatorFacade.selectedMandatorId() : 'Todos os mandators' }}
            </span>
          </div>

          @if (obs.topRules.length === 0) {
            <div class="muted" style="font-size: 12.5px;">Nenhuma regra avaliada nesta sessao do backend ainda.</div>
          } @else {
            <table class="table">
              <thead>
                <tr>
                  <th>Regra</th>
                  <th>Matches</th>
                  <th>Shadow</th>
                  <th>Hit Rate</th>
                  <th>Media (us)</th>
                </tr>
              </thead>
              <tbody>
                @for (rule of obs.topRules; track rule.mandatorId + '::' + rule.ruleId) {
                  <tr>
                    <td>
                      <div><strong>{{ rule.ruleName }}</strong></div>
                      <div class="muted mono" style="font-size: 11px;">{{ rule.mandatorId }} · {{ rule.ruleId }}</div>
                    </td>
                    <td class="mono">{{ rule.matchedCount }}</td>
                    <td class="mono muted">{{ rule.shadowMatchedCount }}</td>
                    <td class="mono">{{ rule.hitRatePercent | number:'1.0-1' }}%</td>
                    <td class="mono" style="color: var(--info);">{{ rule.averageDurationMicros | number:'1.0-1' }} us</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <div class="card">
          <div class="row" style="margin-bottom: 10px;">
            <strong>Saude por Mandator (Tempo Real)</strong>
            <span class="spacer"></span>
            <span class="muted" style="font-size: 12px;">{{ obs.mandators.length }} ativo(s)</span>
          </div>

          @if (obs.mandators.length === 0) {
            <div class="muted" style="font-size: 12.5px;">Nenhum trafego registrado por mandator ainda.</div>
          } @else {
            <table class="table">
              <thead>
                <tr>
                  <th>Mandator</th>
                  <th>Avaliacoes</th>
                  <th>Alertas</th>
                  <th>Erros</th>
                  <th>p50 / p95</th>
                </tr>
              </thead>
              <tbody>
                @for (m of obs.mandators; track m.mandatorId) {
                  <tr>
                    <td class="mono"><strong>{{ m.mandatorId }}</strong></td>
                    <td class="mono">{{ m.totalEvaluations }}</td>
                    <td class="mono">{{ m.alertCount }}</td>
                    <td>
                      <span class="badge" [class.badge-danger]="m.errorCount > 0" [class.badge-archived]="m.errorCount === 0">
                        {{ m.errorCount }}
                      </span>
                    </td>
                    <td class="mono" style="color: var(--info);">
                      {{ m.latency.p50Micros | number:'1.0-0' }} / {{ m.latency.p95Micros | number:'1.0-0' }} us
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>
      </div>
    }

    <!-- Row 4: Persisted Mandator Audit + Inline BPMN Inspection -->
    @if (mandatorFacade.selectedMandatorId()) {
      @if (historyFacade.selectedAuditDetail(); as detail) {
        <div class="card" style="margin-bottom: 16px;">
          <div class="row" style="margin-bottom: 12px;">
            <div>
              <strong>Fluxo BPMN da Avaliacao Auditada</strong>
              <span class="muted mono" style="margin-left: 8px;">
                {{ detail.entry.eventId }} · {{ detail.entry.revisionKey }} v{{ detail.entry.revisionVersion }}
              </span>
            </div>
            <span class="spacer"></span>
            <button class="btn" type="button" (click)="historyFacade.closeAuditDetail()">Fechar</button>
          </div>
          @if (detail.evaluationResult) {
            <ygg-bpmn-execution-flow [result]="detail.evaluationResult" />
          } @else {
            <div class="muted">
              Esta avaliacao foi auditada sem trace detalhado (politica de auditoria atual).
            </div>
          }
        </div>
      }

      <div class="card">
        <div class="row" style="margin-bottom: 12px;">
          <div>
            <strong>Auditoria Persistida de Decisoes</strong>
            @if (historyFacade.summary(); as summary) {
              <span class="muted mono" style="margin-left: 10px; font-size: 12px;">
                Total historico: {{ summary.totalEvaluations }} · Latencia media: {{ summary.averageDurationMicros | number:'1.0-1' }} us
              </span>
            }
          </div>
          <span class="spacer"></span>
          <span class="muted">{{ historyFacade.recentAudit().length }} recentes</span>
        </div>

        @if (historyFacade.recentAudit().length === 0) {
          <div class="muted">Nenhuma decisao auditada no banco para este mandator ainda.</div>
        } @else {
          <table class="table">
            <thead>
              <tr>
                <th>Event ID</th>
                <th>Revisao</th>
                <th>Decisao</th>
                <th>Score</th>
                <th>Reason Codes</th>
                <th>Latencia</th>
                <th>Timestamp</th>
                <th>Fluxo</th>
              </tr>
            </thead>
            <tbody>
              @for (item of historyFacade.recentAudit(); track item.id) {
                <tr>
                  <td class="mono">{{ item.eventId }}</td>
                  <td class="mono">{{ item.revisionKey }} v{{ item.revisionVersion }}</td>
                  <td>
                    <span class="badge" [ngClass]="decisionBadgeClass(item.decision)">
                      {{ item.decision ?? 'NONE' }}
                    </span>
                  </td>
                  <td class="mono">{{ item.score | number:'1.0-2' }}</td>
                  <td class="mono">{{ item.reasonCodes.join(', ') || '-' }}</td>
                  <td class="mono">{{ item.durationMicros }} us</td>
                  <td class="muted mono">{{ item.evaluatedAt | date:'short' }}</td>
                  <td>
                    @if (item.hasTrace) {
                      <button
                        class="btn btn-xs"
                        type="button"
                        [disabled]="historyFacade.loadingDetail()"
                        (click)="inspectAuditFlow(item.id)"
                      >
                        Ver BPMN
                      </button>
                    } @else {
                      <span class="muted" style="font-size: 12px;">sem trace</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    }
  `,
  styles: [`
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 16px;
    }
    .kpi-label {
      font-size: 11.5px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .kpi-value {
      font-size: 22px;
      font-weight: 700;
      margin-top: 6px;
    }
    .dashboard-main-grid {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: 16px;
    }
    .progress-track {
      width: 100%;
      height: 7px;
      border-radius: 999px;
      background: var(--bg-surface-low);
      overflow: hidden;
      border: 1px solid var(--border-subtle);
    }
    .progress-fill {
      height: 100%;
      background: var(--accent);
      transition: width 0.25s ease;
    }
    .fill-info { background: var(--info); }
    .fill-warn { background: var(--warning); }
    .fill-danger { background: var(--danger); }
    .runtime-specs {
      border-top: 1px solid var(--border-subtle);
      padding-top: 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
    }
    .spec-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .auto-refresh-toggle {
      padding: 6px 10px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      cursor: pointer;
      font-size: 12.5px;
    }
    .btn-xs {
      padding: 4px 9px;
      font-size: 11.5px;
    }
    @media (max-width: 1220px) {
      .kpi-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 1100px) {
      .dashboard-main-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 640px) {
      .kpi-row {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class DashboardPage implements OnDestroy {
  readonly metadataFacade = inject(MetadataFacade);
  readonly onboardingFacade = inject(OnboardingFacade);
  readonly mandatorFacade = inject(MandatorFacade);
  readonly historyFacade = inject(HistoryFacade);
  readonly observabilityFacade = inject(ObservabilityFacade);

  readonly autoRefresh = signal(true);
  purgeMessage: string | null = null;
  private pollHandle: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      this.observabilityFacade.load(mandatorId);
      this.historyFacade.loadDashboard(mandatorId);
    });
    this.startPolling();
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  toggleAutoRefresh(enabled: boolean): void {
    this.autoRefresh.set(enabled);
    if (enabled) {
      this.startPolling();
    } else {
      this.stopPolling();
    }
  }

  async refreshAll(): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    await Promise.all([
      this.observabilityFacade.load(mandatorId),
      this.metadataFacade.refreshStorage(),
      this.historyFacade.loadDashboard(mandatorId),
    ]);
  }

  async resetMetrics(): Promise<void> {
    await this.observabilityFacade.reset(this.mandatorFacade.selectedMandatorId());
  }

  async provisionDemo(): Promise<void> {
    await this.onboardingFacade.provisionPixDemoScenario();
    await this.refreshAll();
  }

  async purgeCache(): Promise<void> {
    const purged = await this.metadataFacade.purgeExpiredCache();
    this.purgeMessage = `${purged} entrada(s) expirada(s) removida(s).`;
    await this.observabilityFacade.load(this.mandatorFacade.selectedMandatorId());
  }

  async inspectAuditFlow(auditId: number): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    await this.historyFacade.openAuditDetail(mandatorId, auditId);
  }

  decisionEntries(counts: Record<string, number> | null | undefined): [string, number][] {
    return counts ? Object.entries(counts) : [];
  }

  decisionPercent(count: number, total: number): number {
    if (!total || total <= 0) return 0;
    return Math.min(100, (count / total) * 100);
  }

  clampPercent(value: number): number {
    return Math.max(0, Math.min(100, value));
  }

  formatCpu(value: number): string {
    return value < 0 ? 'n/a' : `${value.toFixed(1)}%`;
  }

  formatUptime(seconds: number): string {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  }

  decisionBadgeClass(decision: string | null): string {
    switch (decision) {
      case 'APPROVE':
        return 'badge-champion';
      case 'DECLINE':
        return 'badge-danger';
      case 'CHALLENGE':
      case 'REVIEW':
        return 'badge-challenger';
      default:
        return 'badge-info';
    }
  }

  decisionFillClass(decision: string): string {
    switch (decision) {
      case 'APPROVE':
        return '';
      case 'DECLINE':
        return 'fill-danger';
      case 'CHALLENGE':
      case 'REVIEW':
        return 'fill-warn';
      default:
        return 'fill-info';
    }
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollHandle = setInterval(() => {
      if (this.autoRefresh()) {
        const mandatorId = this.mandatorFacade.selectedMandatorId();
        this.observabilityFacade.load(mandatorId);
        if (mandatorId) {
          this.historyFacade.loadDashboard(mandatorId);
        }
      }
    }, 5000);
  }

  private stopPolling(): void {
    if (this.pollHandle) {
      clearInterval(this.pollHandle);
      this.pollHandle = null;
    }
  }
}
