import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MandatorFacade } from '../../application/mandator.facade';
import { ToastService } from '../../application/toast.service';
import { Mandator } from '../../domain/mandator.model';
import { InfoTipComponent } from '../components/info-tip.component';

@Component({
  selector: 'ygg-mandator-list-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InfoTipComponent],
  template: `
    <div class="row" style="margin-bottom: 16px; align-items: flex-end; gap: 12px; flex-wrap: wrap;">
      <div>
        <div class="row" style="gap: 8px;">
          <h1 style="margin: 0; font-size: 24px;">Mandators &amp; Governança 4-Olhos</h1>
          <ygg-info-tip term="mandator" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Crie seu domínio isolado (tenant) e siga automaticamente para o <strong>Wizard Guiado</strong> para configurar Listas, Modelo, Profiling, Regras e Go-Live.
        </p>
      </div>
      <span class="spacer"></span>
      <a routerLink="/integrations" class="btn">
        <span class="material-symbols-outlined" style="font-size: 16px;">vpn_key</span>
        API Keys &amp; Webhooks
      </a>
      <a routerLink="/wizard" class="btn btn-primary">
        <span class="material-symbols-outlined" style="font-size: 16px;">auto_fix_high</span>
        Abrir Wizard Completo
      </a>
    </div>

    <!-- Visual Guided Flow Roadmap -->
    <div class="card flow-roadmap" style="margin-bottom: 18px;">
      <div class="row" style="justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; flex-wrap: wrap;">
        <div class="row" style="gap: 8px;">
          <span class="material-symbols-outlined" style="font-size: 18px; color: var(--accent);">route</span>
          <strong style="font-size: 13.5px;">Qual é o fluxo completo depois de criar o Mandator?</strong>
        </div>
        <span class="muted" style="font-size: 12px;">O Wizard guia todas as 7 etapas até o endpoint pronto</span>
      </div>
      <div class="roadmap-steps">
        <div class="rm-step rm-step-here">
          <span class="rm-num mono">1</span>
          <span>Mandator</span>
        </div>
        <span class="rm-arrow">→</span>
        <div class="rm-step">
          <span class="rm-num mono">2</span>
          <span>Listas O(1)</span>
        </div>
        <span class="rm-arrow">→</span>
        <div class="rm-step">
          <span class="rm-num mono">3</span>
          <span>Modelo &amp; Atributos</span>
        </div>
        <span class="rm-arrow">→</span>
        <div class="rm-step">
          <span class="rm-num mono">4</span>
          <span>Profiling RAM</span>
        </div>
        <span class="rm-arrow">→</span>
        <div class="rm-step">
          <span class="rm-num mono">5</span>
          <span>Regras</span>
        </div>
        <span class="rm-arrow">→</span>
        <div class="rm-step">
          <span class="rm-num mono">6</span>
          <span>Final Rules</span>
        </div>
        <span class="rm-arrow">→</span>
        <div class="rm-step">
          <span class="rm-num mono">7</span>
          <span>Simular &amp; Go-Live</span>
        </div>
      </div>
    </div>

    @if (facade.error()) {
      <div class="alert-error" style="margin-bottom: 14px;">{{ facade.error() }}</div>
    }

    @if (recentlySavedMandator(); as saved) {
      <div class="card next-step-banner" style="margin-bottom: 18px;">
        <div class="row" style="justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div class="row" style="gap: 10px; align-items: center;">
            <span class="material-symbols-outlined" style="font-size: 24px; color: var(--accent);">check_circle</span>
            <div>
              <div style="font-weight: 700; font-size: 14px;">
                Mandator "{{ saved.name }}" (<code class="mono">{{ saved.id }}</code>) pronto!
              </div>
              <div class="muted" style="font-size: 12.5px;">
                Próximo passo: configure Listas O(1), Modelo, Counters, Regras e publique seu Champion no Wizard Guiado.
              </div>
            </div>
          </div>
          <div class="row" style="gap: 8px;">
            <button type="button" class="btn btn-primary btn-sm" (click)="openWizard(saved)">
              <span class="material-symbols-outlined" style="font-size: 16px;">auto_fix_high</span>
              Continuar no Wizard (Passo 2) →
            </button>
            <button type="button" class="btn btn-sm" (click)="recentlySavedMandator.set(null)">Fechar</button>
          </div>
        </div>
      </div>
    }

    <div class="grid-2" style="gap: 18px;">
      <div class="card">
        <div class="row" style="justify-content: space-between; margin-bottom: 12px;">
          <h3 style="margin: 0;">{{ editingMode() ? 'Atualizar Mandator' : 'Criar Novo Mandator' }}</h3>
          @if (editingMode()) {
            <button type="button" class="btn btn-xs" (click)="resetForm()">Cancelar edição</button>
          }
        </div>
        <div style="display: grid; gap: 12px;">
          <label>
            <span class="muted" style="font-size: 12px; font-weight: 600;">Identificador (slug)</span>
            <input class="input mono" [(ngModel)]="formId" [readonly]="editingMode()" placeholder="ex: payments-pix" />
          </label>
          <label>
            <span class="muted" style="font-size: 12px; font-weight: 600;">Nome</span>
            <input class="input" [(ngModel)]="formName" placeholder="ex: Pagamentos PIX" />
          </label>
          <label>
            <span class="muted" style="font-size: 12px; font-weight: 600;">Descrição</span>
            <input class="input" [(ngModel)]="formDescription" placeholder="Motor antifraude PIX em tempo real" />
          </label>
          <label class="row" style="cursor: pointer;">
            <input type="checkbox" [(ngModel)]="formActive" />
            <span>Ativo</span>
          </label>
          <div class="row" style="gap: 6px; align-items: flex-start;">
            <label class="row" style="cursor: pointer;">
              <input type="checkbox" [(ngModel)]="formDualControl" />
              <span><strong>Dual-Control (4-olhos)</strong>: exigir aprovação de um segundo revisor para promover Champion</span>
            </label>
            <ygg-info-tip term="dualControl" />
          </div>

          @if (!editingMode()) {
            <div class="wizard-opt-box">
              <label class="row" style="cursor: pointer; gap: 8px;">
                <input type="checkbox" [(ngModel)]="continueToWizard" />
                <span>
                  <strong>Continuar automaticamente no Wizard Guiado</strong> após criar (vai direto ao Passo 2: Listas O(1) → Modelo → Regras → Go-Live)
                </span>
              </label>
            </div>
          }

          <div class="row" style="gap: 8px;">
            <button class="btn btn-primary" type="button" (click)="save()" [disabled]="!formId.trim() || !formName.trim()">
              <span class="material-symbols-outlined" style="font-size: 17px;">
                {{ !editingMode() && continueToWizard ? 'auto_fix_high' : 'save' }}
              </span>
              {{ !editingMode() && continueToWizard ? 'Criar Mandator & Abrir Wizard →' : 'Salvar Mandator' }}
            </button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top: 0;">Mandators Cadastrados ({{ facade.mandators().length }})</h3>
        @if (facade.mandators().length === 0) {
          <p class="muted">Nenhum mandator cadastrado ainda. Crie o primeiro ao lado para iniciar o Wizard Guiado automaticamente.</p>
        } @else {
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nome</th>
                <th>Governança</th>
                <th style="text-align: right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (item of facade.mandators(); track item.id) {
                <tr>
                  <td class="mono">{{ item.id }}</td>
                  <td>
                    <div><strong>{{ item.name }}</strong></div>
                    @if (item.description) {
                      <div class="muted" style="font-size: 12px;">{{ item.description }}</div>
                    }
                  </td>
                  <td>
                    <div class="row" style="gap: 4px; flex-wrap: wrap;">
                      <span class="badge mono" [class.badge-champion]="item.active" [class.badge-archived]="!item.active">
                        {{ item.active ? 'ATIVO' : 'INATIVO' }}
                      </span>
                      @if (item.dualControlEnabled) {
                        <span class="badge badge-info mono">4-OLHOS</span>
                      }
                      @if (facade.selectedMandatorId() === item.id) {
                        <span class="badge badge-champion mono">EM USO</span>
                      }
                    </div>
                  </td>
                  <td class="row" style="justify-content: flex-end; gap: 6px; flex-wrap: wrap;">
                    <button
                      class="btn btn-primary btn-xs"
                      type="button"
                      (click)="openWizard(item)"
                      title="Continuar configuração deste Mandator no Wizard Guiado"
                    >
                      Wizard →
                    </button>
                    <button class="btn btn-xs" type="button" (click)="edit(item)">Editar</button>
                    @if (facade.selectedMandatorId() !== item.id) {
                      <button class="btn btn-xs" type="button" (click)="facade.select(item.id)">Usar</button>
                    }
                    <button class="btn btn-danger btn-xs" type="button" (click)="confirmRemove(item)">Excluir</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </div>
  `,
  styles: [`
    .flow-roadmap {
      padding: 14px 18px;
    }
    .roadmap-steps {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .rm-step {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      border-radius: 9999px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      font-weight: 500;
      color: var(--text-secondary);
    }
    .rm-step-here {
      background: var(--accent-soft);
      border-color: var(--accent);
      color: var(--accent);
      font-weight: 700;
    }
    .rm-num {
      width: 18px;
      height: 18px;
      border-radius: 9999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10.5px;
      font-weight: 700;
    }
    .rm-step-here .rm-num {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--on-accent);
    }
    .rm-arrow {
      color: var(--border-strong);
      font-size: 12px;
    }
    .next-step-banner {
      padding: 14px 18px;
      border-color: var(--accent);
      background: var(--accent-soft);
    }
    .wizard-opt-box {
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 12.5px;
    }
  `],
})
export class MandatorListPage implements OnInit {
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly facade = inject(MandatorFacade);

  readonly editingMode = signal(false);
  readonly recentlySavedMandator = signal<Mandator | null>(null);

  formId = '';
  formName = '';
  formDescription = '';
  formActive = true;
  formDualControl = false;
  continueToWizard = true;

  ngOnInit(): void {
    void this.facade.loadAll();
  }

  edit(item: Mandator): void {
    this.editingMode.set(true);
    this.formId = item.id;
    this.formName = item.name;
    this.formDescription = item.description ?? '';
    this.formActive = item.active;
    this.formDualControl = Boolean(item.dualControlEnabled);
  }

  resetForm(): void {
    this.editingMode.set(false);
    this.formId = '';
    this.formName = '';
    this.formDescription = '';
    this.formActive = true;
    this.formDualControl = false;
  }

  openWizard(item: Mandator): void {
    this.facade.select(item.id);
    void this.router.navigate(['/wizard'], {
      queryParams: { mandatorId: item.id, step: 2 },
    });
  }

  async confirmRemove(item: Mandator): Promise<void> {
    if (!window.confirm(`Deseja realmente excluir o Mandator "${item.name}" (${item.id})?`)) {
      return;
    }
    await this.facade.remove(item.id);
  }

  async save(): Promise<void> {
    const isNew = !this.editingMode();
    const payload: Mandator = {
      id: this.formId.trim(),
      name: this.formName.trim(),
      description: this.formDescription.trim() || null,
      active: this.formActive,
      dualControlEnabled: this.formDualControl,
    };
    await this.facade.save(payload);
    this.resetForm();

    if (isNew && this.continueToWizard) {
      this.toast.success(
        'Mandator criado!',
        `Seguindo para o Passo 2 do Wizard Guiado em "${payload.name}".`
      );
      void this.router.navigate(['/wizard'], {
        queryParams: { mandatorId: payload.id, step: 2 },
      });
      return;
    }

    this.recentlySavedMandator.set(payload);
    this.toast.success('Mandator salvo', `"${payload.name}" (${payload.id}) atualizado.`);
  }
}
