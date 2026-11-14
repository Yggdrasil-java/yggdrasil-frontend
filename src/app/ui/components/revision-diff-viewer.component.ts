import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DiffChangeType,
  FieldChange,
  RevisionDiffReport,
  RevisionEntryDiff,
  RevisionSectionDiff,
} from '../../domain/revision-diff.models';

interface DiffTokenSegment {
  kind: 'same' | 'del' | 'add';
  text: string;
}

@Component({
  selector: 'ygg-revision-diff-viewer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (report) {
      <div class="diff-shell">
        <!-- Summary Header -->
        <div class="diff-summary-bar">
          <div class="row" style="justify-content: space-between; gap: 12px;">
            <div>
              <strong class="mono" style="font-size: 13.5px;">
                @if (report.initialDeployment) {
                  (Primeiro Go-Live) &rarr; v{{ report.targetVersion }}
                } @else {
                  v{{ report.baseVersion }} ({{ report.baseRevisionId }}) &rarr; v{{ report.targetVersion }} ({{ report.targetRevisionId }})
                }
              </strong>
              <div class="row" style="margin-top: 8px; gap: 8px;">
                <span class="badge badge-champion mono">+{{ report.impactSummary.addedCount }} adicionados</span>
                <span class="badge badge-challenger mono">~{{ report.impactSummary.modifiedCount }} modificados</span>
                <span class="badge badge-danger mono">-{{ report.impactSummary.removedCount }} removidos</span>
                @if (report.impactSummary.affectsLiveDecisions) {
                  <span class="badge badge-info">Altera logica de decisao em producao</span>
                }
              </div>
            </div>

            <div class="row" style="gap: 10px;">
              <label class="row toggle-pill">
                <input type="checkbox" [(ngModel)]="showUnchanged" />
                <span>Inalterados</span>
              </label>
              <label class="row toggle-pill">
                <input type="checkbox" [(ngModel)]="showRawJson" />
                <span>JSON lado a lado</span>
              </label>
            </div>
          </div>

          <!-- Search & Change-Type Filter Chips -->
          <div class="row" style="margin-top: 12px; gap: 8px; flex-wrap: wrap;">
            <input
              class="input"
              style="max-width: 280px; padding: 6px 10px; font-size: 12.5px;"
              [(ngModel)]="filterQuery"
              placeholder="Filtrar por regra, counter ou ID..."
            />
            <button class="chip-btn" [class.chip-active]="changeFilter === 'ALL'" (click)="changeFilter = 'ALL'">
              Todos
            </button>
            <button class="chip-btn" [class.chip-active]="changeFilter === 'ADDED'" (click)="changeFilter = 'ADDED'">
              + Adicionados
            </button>
            <button class="chip-btn" [class.chip-active]="changeFilter === 'MODIFIED'" (click)="changeFilter = 'MODIFIED'">
              ~ Modificados
            </button>
            <button class="chip-btn" [class.chip-active]="changeFilter === 'REMOVED'" (click)="changeFilter = 'REMOVED'">
              - Removidos
            </button>
          </div>
        </div>

        <!-- Automatic Semantic Risk Alerts -->
        @if (riskAlerts(report).length > 0) {
          <div class="risk-panel">
            <div class="risk-title">ALERTAS AUTOMATICOS DE RISCO PRE-GO-LIVE ({{ riskAlerts(report).length }})</div>
            <ul class="risk-list">
              @for (alert of riskAlerts(report); track $index) {
                <li>{{ alert }}</li>
              }
            </ul>
          </div>
        }

        <!-- Operational Impact Badges (Profiling Indexes & Reference Lists) -->
        @if (
          report.impactSummary.addedProfilingIndexes.length > 0 ||
          report.impactSummary.removedProfilingIndexes.length > 0 ||
          report.impactSummary.addedReferenceLists.length > 0 ||
          report.impactSummary.removedReferenceLists.length > 0
        ) {
          <div class="impact-panel">
            <div class="muted" style="font-size: 11px; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.04em;">
              Impacto Operacional (Indices de Profiling &amp; Listas Masterdata)
            </div>
            <div class="row" style="gap: 8px;">
              @for (idx of report.impactSummary.addedProfilingIndexes; track $index) {
                <span class="badge badge-champion mono">+ Indice: [{{ idx.join(', ') }}]</span>
              }
              @for (idx of report.impactSummary.removedProfilingIndexes; track $index) {
                <span class="badge badge-danger mono">- Indice: [{{ idx.join(', ') }}]</span>
              }
              @for (list of report.impactSummary.addedReferenceLists; track list) {
                <span class="badge badge-info mono">+ Lista: {{ list }}</span>
              }
              @for (list of report.impactSummary.removedReferenceLists; track list) {
                <span class="badge badge-archived mono">- Lista: {{ list }}</span>
              }
            </div>
          </div>
        }

        @if (!report.hasChanges) {
          <div class="alert-success">Nenhuma diferenca estrutural entre as duas revisoes.</div>
        }

        <!-- Metadata Changes -->
        @if (report.metadataChanges.length > 0 && (changeFilter === 'ALL' || changeFilter === 'MODIFIED')) {
          <div class="section-card">
            <div class="row" style="margin-bottom: 8px;">
              <strong>Metadados do Modelo</strong>
              <span class="badge badge-challenger mono">{{ report.metadataChanges.length }} alteracao(oes)</span>
            </div>
            <table class="table">
              <thead>
                <tr>
                  <th style="width: 170px;">Campo</th>
                  <th>Antes (Base)</th>
                  <th>Depois (Alvo)</th>
                </tr>
              </thead>
              <tbody>
                @for (fc of report.metadataChanges; track fc.fieldName) {
                  <tr>
                    <td class="mono">{{ fc.fieldName }}</td>
                    <td class="mono val-before">{{ formatVal(fc.beforeValue) }}</td>
                    <td class="mono val-after">{{ formatVal(fc.afterValue) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <!-- Semantic Sections -->
        @for (section of visibleSections(report.sections); track section.sectionName) {
          <div class="section-card">
            <div class="row" style="margin-bottom: 10px;">
              <strong>{{ sectionLabel(section.sectionName) }}</strong>
              <span class="spacer"></span>
              @if (section.addedCount > 0) {
                <span class="badge badge-champion mono">+{{ section.addedCount }}</span>
              }
              @if (section.modifiedCount > 0) {
                <span class="badge badge-challenger mono">~{{ section.modifiedCount }}</span>
              }
              @if (section.removedCount > 0) {
                <span class="badge badge-danger mono">-{{ section.removedCount }}</span>
              }
              <span class="muted mono" style="font-size: 11.5px;">{{ section.unchangedCount }} igual(is)</span>
            </div>

            @for (entry of visibleEntries(section); track entry.itemId) {
              <div class="entry-card" [ngClass]="entryBorderClass(entry.changeType)">
                <div class="row" style="margin-bottom: 6px;">
                  <span class="badge mono" [ngClass]="changeBadgeClass(entry.changeType)">{{ entry.changeType }}</span>
                  <strong>{{ entry.itemName }}</strong>
                  <span class="muted mono" style="font-size: 11.5px;">({{ entry.itemId }})</span>
                  <span class="spacer"></span>
                  @if (entrySummaryPill(entry); as pill) {
                    <span class="badge badge-info mono">{{ pill }}</span>
                  }
                </div>

                @if (entry.changeType === 'MODIFIED' && entry.fieldChanges.length > 0) {
                  <table class="table" style="font-size: 12.5px;">
                    <thead>
                      <tr>
                        <th style="width: 140px;">Campo</th>
                        <th>Diff Semantico (Inline)</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (fc of entry.fieldChanges; track fc.fieldName) {
                        <tr>
                          <td class="mono">{{ fc.fieldName }}</td>
                          <td>
                            @if (isInlineDiffable(fc)) {
                              <div class="inline-diff mono">
                                @for (seg of computeTokenDiff(formatVal(fc.beforeValue), formatVal(fc.afterValue)); track $index) {
                                  @if (seg.kind === 'same') {
                                    <span>{{ seg.text }}</span>
                                  } @else if (seg.kind === 'del') {
                                    <span class="tok-del">{{ seg.text }}</span>
                                  } @else {
                                    <span class="tok-add">{{ seg.text }}</span>
                                  }
                                }
                              </div>
                            } @else {
                              <div class="row mono" style="gap: 8px;">
                                <span class="tok-del">{{ formatVal(fc.beforeValue) }}</span>
                                <span class="muted">&rarr;</span>
                                <span class="tok-add">{{ formatVal(fc.afterValue) }}</span>
                              </div>
                            }
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                }

                @if (showRawJson && (entry.beforeSnapshot || entry.afterSnapshot)) {
                  <div class="grid-2" style="margin-top: 8px;">
                    <div>
                      <div class="muted" style="font-size: 11px; margin-bottom: 3px;">JSON Antes</div>
                      <pre class="json-pane">{{ formatJson(entry.beforeSnapshot) }}</pre>
                    </div>
                    <div>
                      <div class="muted" style="font-size: 11px; margin-bottom: 3px;">JSON Depois</div>
                      <pre class="json-pane">{{ formatJson(entry.afterSnapshot) }}</pre>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .diff-shell {
      display: grid;
      gap: 12px;
    }
    .diff-summary-bar {
      padding: 14px 16px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .toggle-pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      cursor: pointer;
    }
    .chip-btn {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .chip-active {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--on-accent);
      font-weight: 600;
    }
    .risk-panel {
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--warning-bg);
      border: 1px solid var(--warning);
    }
    .risk-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: var(--on-warning-bg);
      margin-bottom: 6px;
    }
    .risk-list {
      margin: 0;
      padding-left: 18px;
      font-size: 12.5px;
      color: var(--on-warning-bg);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .impact-panel {
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--info-bg);
      border: 1px solid var(--info);
    }
    .section-card {
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .entry-card {
      padding: 11px 13px;
      margin-bottom: 8px;
      border-radius: 8px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-left-width: 3px;
    }
    .entry-added { border-left-color: var(--success); }
    .entry-modified { border-left-color: var(--warning); }
    .entry-removed { border-left-color: var(--danger); }
    .entry-unchanged { border-left-color: var(--border-strong); opacity: 0.78; }
    .val-before { color: var(--danger); word-break: break-word; }
    .val-after { color: var(--success); word-break: break-word; }
    .inline-diff {
      line-height: 1.7;
      word-break: break-word;
      white-space: pre-wrap;
    }
    .tok-del {
      background: var(--danger-bg);
      color: var(--on-danger-bg);
      text-decoration: line-through;
      padding: 1px 5px;
      border-radius: 4px;
      margin-right: 2px;
    }
    .tok-add {
      background: var(--success-bg);
      color: var(--on-success-bg);
      font-weight: 600;
      padding: 1px 5px;
      border-radius: 4px;
    }
    .json-pane {
      margin: 0;
      padding: 8px;
      border-radius: 6px;
      background: var(--bg-code);
      border: 1px solid var(--border-subtle);
      font-family: var(--font-mono);
      font-size: 11px;
      overflow-x: auto;
      max-height: 220px;
    }
  `],
})
export class RevisionDiffViewerComponent {
  @Input({ required: true }) report!: RevisionDiffReport;

  showUnchanged = false;
  showRawJson = false;
  filterQuery = '';
  changeFilter: 'ALL' | 'ADDED' | 'MODIFIED' | 'REMOVED' = 'ALL';

  visibleSections(sections: RevisionSectionDiff[]): RevisionSectionDiff[] {
    return sections.filter((s) => this.visibleEntries(s).length > 0);
  }

  visibleEntries(section: RevisionSectionDiff): RevisionEntryDiff[] {
    const q = this.filterQuery.trim().toLowerCase();
    return section.entries.filter((e) => {
      if (!this.showUnchanged && e.changeType === 'UNCHANGED') return false;
      if (this.changeFilter !== 'ALL' && e.changeType !== this.changeFilter) return false;
      if (q) {
        const hay = `${e.itemId} ${e.itemName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  riskAlerts(report: RevisionDiffReport): string[] {
    const alerts: string[] = [];
    for (const section of report.sections) {
      if (section.sectionName !== 'rules' && section.sectionName !== 'finalRules') continue;
      for (const entry of section.entries) {
        if (entry.changeType === 'REMOVED') {
          alerts.push(`Regra removida (${section.sectionName}): "${entry.itemName}" (${entry.itemId}).`);
        }
        if (entry.changeType === 'MODIFIED') {
          for (const fc of entry.fieldChanges) {
            if (fc.fieldName === 'decision') {
              alerts.push(`Regra "${entry.itemId}" alterou decisao de ${this.formatVal(fc.beforeValue)} para ${this.formatVal(fc.afterValue)}.`);
            } else if (fc.fieldName === 'mode' && String(fc.afterValue) === 'ACTIVE') {
              alerts.push(`Regra "${entry.itemId}" foi promovida de ${this.formatVal(fc.beforeValue)} para ACTIVE (impacto imediato).`);
            } else if (fc.fieldName === 'condition') {
              alerts.push(`Condicao logica alterada na regra "${entry.itemId}" (${entry.itemName}).`);
            }
          }
        }
      }
    }
    if (report.impactSummary.addedProfilingIndexes.length > 0) {
      alerts.push(`Serao materializados ${report.impactSummary.addedProfilingIndexes.length} novo(s) indice(s) de profiling em RAM.`);
    }
    return alerts.slice(0, 8);
  }

  entrySummaryPill(entry: RevisionEntryDiff): string | null {
    const snap = (entry.afterSnapshot ?? entry.beforeSnapshot) as Record<string, unknown> | null;
    if (!snap) return null;
    const parts: string[] = [];
    if (snap['decision']) parts.push(String(snap['decision']));
    if (snap['score'] !== undefined && snap['score'] !== null) parts.push(`score ${snap['score']}`);
    if (snap['mode']) parts.push(String(snap['mode']));
    if (snap['aggregation']) parts.push(String(snap['aggregation']));
    if (snap['operation']) parts.push(String(snap['operation']));
    return parts.length > 0 ? parts.join(' · ') : null;
  }

  isInlineDiffable(fc: FieldChange): boolean {
    return fc.fieldName === 'condition' || fc.fieldName === 'filter' || fc.fieldName === 'description';
  }

  computeTokenDiff(before: string, after: string): DiffTokenSegment[] {
    const a = before.split(/(\s+)/);
    const b = after.split(/(\s+)/);
    const m = a.length;
    const n = b.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const out: DiffTokenSegment[] = [];
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) {
        out.push({ kind: 'same', text: a[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        if (a[i].trim().length > 0) out.push({ kind: 'del', text: a[i] });
        i++;
      } else {
        if (b[j].trim().length > 0) out.push({ kind: 'add', text: b[j] });
        else out.push({ kind: 'same', text: b[j] });
        j++;
      }
    }
    while (i < m) {
      if (a[i].trim().length > 0) out.push({ kind: 'del', text: a[i] });
      i++;
    }
    while (j < n) {
      if (b[j].trim().length > 0) out.push({ kind: 'add', text: b[j] });
      else out.push({ kind: 'same', text: b[j] });
      j++;
    }
    return out;
  }

  sectionLabel(name: string): string {
    switch (name) {
      case 'rules':
        return 'Regras Padrao';
      case 'finalRules':
        return 'Final Rules';
      case 'counters':
        return 'Counters (Velocidade / Profiling)';
      case 'precedents':
        return 'Precedents (Historico / Geo)';
      case 'attributes':
        return 'Catalogo de Atributos';
      case 'decisions':
        return 'Definicoes de Decisao';
      default:
        return name;
    }
  }

  changeBadgeClass(type: DiffChangeType): string {
    switch (type) {
      case 'ADDED':
        return 'badge-champion';
      case 'MODIFIED':
        return 'badge-challenger';
      case 'REMOVED':
        return 'badge-danger';
      default:
        return 'badge-archived';
    }
  }

  entryBorderClass(type: DiffChangeType): string {
    switch (type) {
      case 'ADDED':
        return 'entry-added';
      case 'MODIFIED':
        return 'entry-modified';
      case 'REMOVED':
        return 'entry-removed';
      default:
        return 'entry-unchanged';
    }
  }

  formatVal(value: unknown): string {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  formatJson(value: unknown): string {
    return value ? JSON.stringify(value, null, 2) : '—';
  }
}
