import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ConditionGroup,
  createDefaultConditionLeaf,
} from '../../domain/condition.models';
import { MetadataFacade } from '../../application/metadata.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { ConditionTreeBuilderComponent } from '../components/condition-tree-builder.component';
import { InfoTipComponent } from '../components/info-tip.component';
import { HistoryFacade } from '../../application/history.facade';
import { EventQuery, SearchAggregation } from '../../domain/history.models';

@Component({
  selector: 'ygg-event-search-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConditionTreeBuilderComponent, InfoTipComponent],
  template: `
    <div class="row" style="margin-bottom: 16px;">
      <div>
        <div class="row" style="gap: 8px;">
          <h2 style="margin: 0;">Pesquisa Histórica de Eventos</h2>
          <ygg-info-tip term="facets" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Consulte meses de histórico em uma única chamada com filtros compostos, agregações inline e facets.
        </p>
      </div>
    </div>

    @if (!mandatorFacade.selectedMandatorId()) {
      <div class="card" style="display: flex; flex-direction: column; gap: 10px;">
        <div style="font-weight: 700; font-size: 15px;">Selecione ou crie um Mandator na barra lateral para pesquisar o histórico</div>
        <div class="muted" style="font-size: 13px;">
          Cada Mandator mantém seu próprio histórico isolado de eventos para consultas, agregações e backtesting.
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
      @if (historyFacade.feedback()) {
        <div class="alert-success" style="margin-bottom: 12px;">{{ historyFacade.feedback() }}</div>
      }
      @if (historyFacade.error()) {
        <div class="alert-error" style="margin-bottom: 12px;">{{ historyFacade.error() }}</div>
      }

      <div class="card" style="margin-bottom: 16px;">
        <div class="grid-4" style="margin-bottom: 14px;">
          <div>
            <label class="muted">De (ISO / Data)</label>
            <input class="input" type="datetime-local" [(ngModel)]="fromLocal" />
          </div>
          <div>
            <label class="muted">Até (ISO / Data)</label>
            <input class="input" type="datetime-local" [(ngModel)]="toLocal" />
          </div>
          <div>
            <label class="muted">Actual Label (opcional)</label>
            <input class="input mono" [(ngModel)]="actualLabel" placeholder="FRAUD / LEGIT" />
          </div>
          <div>
            <label class="muted">Ordenação &amp; Limite</label>
            <div class="row">
              <select class="select" style="flex: 1;" [(ngModel)]="sortDirection">
                <option value="DESCENDING">DESCENDING</option>
                <option value="ASCENDING">ASCENDING</option>
              </select>
              <input class="input" type="number" style="width: 80px;" [(ngModel)]="limit" min="1" max="500" />
            </div>
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <div class="muted" style="font-size: 12px; margin-bottom: 6px;">FILTRO DECLARATIVO (AND / OR / NOT)</div>
          <ygg-condition-tree-builder
            [node]="filterRoot"
            [removable]="false"
            [fieldSuggestions]="['type', 'amount', 'currency', 'customerId', 'card.id', 'merchant.country']"
          />
        </div>

        <div class="grid-2" style="margin-bottom: 14px;">
          <div>
            <div class="row" style="margin-bottom: 6px;">
              <span class="muted" style="font-size: 12px;">AGREGAÇÕES INLINE</span>
              <span class="spacer"></span>
              <button class="btn" type="button" style="padding: 4px 10px; font-size: 12px;" (click)="addAggregation()">
                + Agregação
              </button>
            </div>
            @for (agg of aggregations; track $index) {
              <div class="row" style="margin-bottom: 6px;">
                <input class="input mono" style="flex: 1;" [(ngModel)]="agg.name" placeholder="nome" />
                <select class="select" style="width: 170px;" [(ngModel)]="agg.function">
                  @for (fn of aggregationFunctions(); track fn) {
                    <option [value]="fn">{{ fn }}</option>
                  }
                </select>
                <input class="input mono" style="flex: 1;" [(ngModel)]="agg.field" placeholder="campo (ex: amount)" />
                <button class="btn btn-danger" type="button" (click)="removeAggregation($index)">x</button>
              </div>
            }
          </div>

          <div>
            <label class="muted" style="font-size: 12px;">FACET FIELDS (separados por vírgula)</label>
            <input class="input mono" [(ngModel)]="facetFieldsCsv" placeholder="customerId, merchant.country, _actualLabel" />
          </div>
        </div>

        <button class="btn btn-primary" type="button" [disabled]="historyFacade.loading()" (click)="runSearch()">
          {{ historyFacade.loading() ? 'Pesquisando...' : 'Executar Pesquisa Histórica' }}
        </button>
      </div>

      @if (historyFacade.searchPage(); as page) {
        <div class="grid-2" style="margin-bottom: 16px;">
          <div class="card">
            <div class="muted" style="font-size: 12px; margin-bottom: 8px;">
              AGREGACOES ({{ page.totalMatched }} eventos correspondentes)
            </div>
            @if (entries(page.aggregations).length === 0) {
              <div class="muted">Sem agregacoes configuradas.</div>
            } @else {
              <div class="grid-2">
                @for (entry of entries(page.aggregations); track entry[0]) {
                  <div class="kpi-box">
                    <div class="muted mono" style="font-size: 12px;">{{ entry[0] }}</div>
                    <div class="mono" style="font-size: 18px; font-weight: 700;">{{ entry[1] ?? '-' }}</div>
                  </div>
                }
              </div>
            }
          </div>

          <div class="card">
            <div class="muted" style="font-size: 12px; margin-bottom: 8px;">FACETS</div>
            @if (entries(page.facets).length === 0) {
              <div class="muted">Sem facets retornados.</div>
            } @else {
              @for (facet of facetEntries(page.facets); track facet[0]) {
                <div style="margin-bottom: 8px;">
                  <div class="mono" style="font-size: 12px; color: var(--info);">{{ facet[0] }}</div>
                  <div class="row" style="margin-top: 4px;">
                    @for (bucket of entries(facet[1]); track bucket[0]) {
                      <span class="badge badge-archived mono">{{ bucket[0] }}: {{ bucket[1] }}</span>
                    }
                  </div>
                </div>
              }
            }
          </div>
        </div>

        <div class="card">
          <div class="row" style="margin-bottom: 10px;">
            <strong>Resultados ({{ page.items.length }} de {{ page.totalMatched }})</strong>
          </div>
          @if (page.items.length === 0) {
            <div class="muted">Nenhum evento encontrado para o filtro informado.</div>
          } @else {
            <table class="table">
              <thead>
                <tr>
                  <th>Event ID</th>
                  <th>Timestamp</th>
                  <th>Label</th>
                  <th>Facts</th>
                </tr>
              </thead>
              <tbody>
                @for (ev of page.items; track ev.eventId) {
                  <tr>
                    <td class="mono">{{ ev.eventId }}</td>
                    <td class="mono muted">{{ ev.timestamp | date:'short' }}</td>
                    <td>
                      @if (ev.actualLabel) {
                        <span class="badge" [class.badge-danger]="ev.actualLabel === 'FRAUD'" [class.badge-champion]="ev.actualLabel !== 'FRAUD'">
                          {{ ev.actualLabel }}
                        </span>
                      } @else {
                        <span class="muted">-</span>
                      }
                    </td>
                    <td class="mono" style="font-size: 12px;">{{ formatFacts(ev.facts) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>
      }
    }
  `,
  styles: [`
    .kpi-box {
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
  `],
})
export class EventSearchPage {
  readonly mandatorFacade = inject(MandatorFacade);
  readonly metadataFacade = inject(MetadataFacade);
  readonly historyFacade = inject(HistoryFacade);
  readonly onboardingFacade = inject(OnboardingFacade);

  fromLocal = '';
  toLocal = '';
  actualLabel = '';
  sortDirection: 'ASCENDING' | 'DESCENDING' = 'DESCENDING';
  limit = 50;
  facetFieldsCsv = 'customerId, _actualLabel';

  filterRoot: ConditionGroup = {
    type: 'GROUP',
    operator: 'AND',
    children: [
      createDefaultConditionLeaf('type', 'EQUALS', 'PURCHASE'),
      createDefaultConditionLeaf('amount', 'GREATER_THAN', 3000),
    ],
  };

  aggregations: SearchAggregation[] = [
    { name: 'totalAmount', function: 'SUM', field: 'amount' },
    { name: 'averageAmount', function: 'AVERAGE', field: 'amount' },
    { name: 'standardDeviation', function: 'STANDARD_DEVIATION', field: 'amount' },
    { name: 'uniqueCustomers', function: 'DISTINCT_COUNT', field: 'customerId' },
  ];

  constructor() {
    this.initDefaultDateWindow();
  }

  aggregationFunctions(): string[] {
    return this.metadataFacade.metadata()?.counterAggregations ?? [
      'COUNT',
      'SUM',
      'AVERAGE',
      'MINIMUM',
      'MAXIMUM',
      'MEDIAN',
      'STANDARD_DEVIATION',
      'PERCENTILE_95',
      'DISTINCT_COUNT',
      'FIRST',
      'LAST',
    ];
  }

  private initDefaultDateWindow(): void {
    const now = new Date();
    const threeMonthsAgo = new Date(now);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    this.fromLocal = this.toDateTimeLocal(threeMonthsAgo);
    this.toLocal = this.toDateTimeLocal(now);
    this.filterRoot = {
      type: 'GROUP',
      operator: 'AND',
      children: [createDefaultConditionLeaf('amount', 'GREATER_THAN', 0)],
    };
  }

  addAggregation(): void {
    this.aggregations.push({ name: `metric_${this.aggregations.length + 1}`, function: 'SUM', field: 'amount' });
  }

  removeAggregation(index: number): void {
    this.aggregations.splice(index, 1);
  }

  async runSearch(): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;

    const query: EventQuery = {
      mandatorId,
      fromInclusive: this.fromLocal ? new Date(this.fromLocal).toISOString() : null,
      toInclusive: this.toLocal ? new Date(this.toLocal).toISOString() : null,
      actualLabel: this.actualLabel.trim() || null,
      filter: this.filterRoot.children.length > 0 ? this.filterRoot : null,
      aggregations: this.aggregations.filter((a) => a.name.trim().length > 0),
      facetFields: this.facetFieldsCsv
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
      sortDirection: this.sortDirection,
      offset: 0,
      limit: this.limit,
    };

    await this.historyFacade.search(mandatorId, query);
  }

  entries(map: Record<string, unknown> | null | undefined): [string, unknown][] {
    return map ? Object.entries(map) : [];
  }

  facetEntries(map: Record<string, Record<string, number>> | null | undefined): [string, Record<string, number>][] {
    return map ? Object.entries(map) : [];
  }

  formatFacts(facts: Record<string, unknown>): string {
    return JSON.stringify(facts);
  }

  private toDateTimeLocal(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
