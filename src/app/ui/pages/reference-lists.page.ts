import { Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MandatorFacade } from '../../application/mandator.facade';
import { MasterdataFacade } from '../../application/masterdata.facade';
import { ReferenceList } from '../../domain/reference-list.model';
import { InfoTipComponent } from '../components/info-tip.component';

@Component({
  selector: 'ygg-reference-lists-page',
  standalone: true,
  imports: [FormsModule, InfoTipComponent],
  template: `
    <div class="row" style="gap: 8px; margin-bottom: 6px;">
      <h2 style="margin: 0;">Masterdata — Listas de Referência</h2>
      <ygg-info-tip term="referenceLists" />
    </div>
    <p class="muted" style="margin-top: 0;">
      Allowlists, Denylists, BINs e países de risco consultados via <span class="mono">IN_LIST</span> e <span class="mono">PREFIX_IN_LIST</span> com cache O(1).
    </p>

    @if (facade.error()) {
      <div class="alert-error" style="margin-bottom: 14px;">{{ facade.error() }}</div>
    }

    <div class="grid-2">
      <div class="card">
        <h3 style="margin-top: 0;">Criar / Editar Lista</h3>
        <div style="display: grid; gap: 10px;">
          <label>
            <span class="muted">Escopo</span>
            <select class="select" [(ngModel)]="scopeMode">
              <option value="MANDATOR" [disabled]="!mandatorFacade.selectedMandatorId()">
                Mandator ativo ({{ mandatorFacade.selectedMandatorId() || 'nenhum selecionado' }})
              </option>
              <option value="GLOBAL">Global (todos os mandators)</option>
            </select>
          </label>
          <label>
            <span class="muted">Nome da Lista</span>
            <input class="input mono" [(ngModel)]="listName" placeholder="ex: high_risk_bins" />
          </label>
          <label>
            <span class="muted">Descrição</span>
            <input class="input" [(ngModel)]="description" placeholder="Prefixos de cartão de alto risco" />
          </label>
          <label class="row">
            <input type="checkbox" [(ngModel)]="caseInsensitive" />
            <span>Ignorar maiúsculas/minúsculas (case-insensitive O(1))</span>
          </label>
          <label>
            <span class="muted">Entradas (uma por linha)</span>
            <textarea class="textarea" rows="6" [(ngModel)]="entriesText" placeholder="411111&#10;550000"></textarea>
          </label>
          <div>
            <button class="btn btn-primary" (click)="save()" [disabled]="!listName.trim()">
              Salvar Lista
            </button>
          </div>
        </div>
      </div>

      <div style="display: grid; gap: 16px;">
        <div class="card">
          <h3 style="margin-top: 0;">Listas do Mandator ({{ facade.mandatorLists().length }})</h3>
          @for (list of facade.mandatorLists(); track list.name) {
            <div class="row" style="padding: 8px 0; border-bottom: 1px solid var(--border-subtle);">
              <div>
                <strong class="mono">{{ list.name }}</strong>
                <span class="badge badge-info" style="margin-left: 8px;">{{ list.entries.length }} itens</span>
                @if (list.description) {
                  <div class="muted" style="font-size: 12px;">{{ list.description }}</div>
                }
              </div>
              <span class="spacer"></span>
              <button class="btn" (click)="edit(list, 'MANDATOR')">Editar</button>
              <button class="btn btn-danger" (click)="remove(list.mandatorId, list.name)">Excluir</button>
            </div>
          } @empty {
            <p class="muted">Nenhuma lista para o mandator selecionado.</p>
          }
        </div>

        <div class="card">
          <h3 style="margin-top: 0;">Listas Globais ({{ facade.globalLists().length }})</h3>
          @for (list of facade.globalLists(); track list.name) {
            <div class="row" style="padding: 8px 0; border-bottom: 1px solid var(--border-subtle);">
              <div>
                <strong class="mono">{{ list.name }}</strong>
                <span class="badge badge-info" style="margin-left: 8px;">{{ list.entries.length }} itens</span>
              </div>
              <span class="spacer"></span>
              <button class="btn" (click)="edit(list, 'GLOBAL')">Editar</button>
              <button class="btn btn-danger" (click)="remove(null, list.name)">Excluir</button>
            </div>
          } @empty {
            <p class="muted">Nenhuma lista global cadastrada.</p>
          }
        </div>
      </div>
    </div>
  `,
})
export class ReferenceListsPage {
  readonly mandatorFacade = inject(MandatorFacade);
  readonly facade = inject(MasterdataFacade);

  scopeMode: 'MANDATOR' | 'GLOBAL' = 'MANDATOR';
  listName = '';
  description = '';
  caseInsensitive = false;
  entriesText = '';

  constructor() {
    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      if (!mandatorId) {
        this.scopeMode = 'GLOBAL';
      }
      void this.facade.loadForMandator(mandatorId);
    });
  }

  edit(list: ReferenceList, scope: 'MANDATOR' | 'GLOBAL'): void {
    this.scopeMode = scope;
    this.listName = list.name;
    this.description = list.description ?? '';
    this.caseInsensitive = list.caseInsensitive;
    this.entriesText = list.entries.join('\n');
  }

  async save(): Promise<void> {
    const targetMandator = this.scopeMode === 'GLOBAL' ? null : this.mandatorFacade.selectedMandatorId();
    const entries = this.entriesText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    await this.facade.save(targetMandator, {
      name: this.listName.trim(),
      description: this.description.trim() || null,
      mandatorId: targetMandator,
      caseInsensitive: this.caseInsensitive,
      entries,
    });
    this.listName = '';
    this.description = '';
    this.entriesText = '';
  }

  async remove(mandatorId: string | null, listName: string): Promise<void> {
    await this.facade.remove(mandatorId, listName, this.mandatorFacade.selectedMandatorId());
  }
}
