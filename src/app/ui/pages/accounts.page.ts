import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AccountFacade } from '../../application/account.facade';
import {
  ROLE_DESCRIPTORS,
  RoleDescriptor,
  UserAccount,
} from '../../domain/account.models';
import { YggdrasilRole } from '../../domain/security.models';

@Component({
  selector: 'ygg-accounts-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="accounts-page">
      <!-- Page Header -->
      <div class="page-head">
        <div>
          <h1 class="page-title">Contas &amp; Controle de Acesso (RBAC)</h1>
          <p class="muted" style="margin: 4px 0 0; font-size: 13.5px;">
            Crie, edite, ative ou revogue contas de usuários e distribua perfis <strong>ADMIN</strong>, <strong>APPROVER</strong>, <strong>AUTHOR</strong> e <strong>VIEWER</strong> para governança 4-Eyes.
          </p>
        </div>
        <div class="row" style="gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn btn-sm" (click)="accountFacade.logout()">
            <span class="material-symbols-outlined" style="font-size: 16px;">logout</span>
            Trocar Conta (Sair)
          </button>
          <button type="button" class="btn btn-sm" (click)="accountFacade.loadAccounts()" [disabled]="accountFacade.loading()">
            <span class="material-symbols-outlined" style="font-size: 16px;">refresh</span>
            Atualizar
          </button>
          <button type="button" class="btn btn-primary btn-sm" (click)="openCreateModal()">
            <span class="material-symbols-outlined" style="font-size: 16px;">person_add</span>
            Nova Conta
          </button>
        </div>
      </div>

      @if (accountFacade.error()) {
        <div class="alert-error">{{ accountFacade.error() }}</div>
      }

      <!-- KPI Summary Row -->
      <div class="kpi-row">
        <div class="card kpi-card">
          <span class="kpi-label">TOTAL DE CONTAS</span>
          <div class="kpi-val">{{ accountFacade.accounts().length }}</div>
          <span class="muted" style="font-size: 12px;">Persistidas no banco ativo</span>
        </div>

        <div class="card kpi-card">
          <span class="kpi-label">CONTAS ATIVAS</span>
          <div class="kpi-val" style="color: var(--success);">{{ activeCount() }}</div>
          <span class="muted" style="font-size: 12px;">Habilitadas para autenticação JWT</span>
        </div>

        <div class="card kpi-card">
          <span class="kpi-label">ADMINISTRADORES</span>
          <div class="kpi-val">{{ adminCount() }}</div>
          <span class="muted" style="font-size: 12px;">Proteção automática do último ADMIN</span>
        </div>

        <div class="card kpi-card">
          <span class="kpi-label">APROVADORES 4-EYES</span>
          <div class="kpi-val">{{ approverCount() }}</div>
          <span class="muted" style="font-size: 12px;">Podem aprovar Champion &amp; rollback</span>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="card filter-card">
        <div class="filter-bar">
          <div class="search-box">
            <span class="material-symbols-outlined muted" style="font-size: 18px;">search</span>
            <input
              class="search-input"
              type="text"
              [(ngModel)]="searchTerm"
              placeholder="Buscar por nome, usuário ou e-mail..."
            />
          </div>

          <div class="row" style="gap: 8px; flex-wrap: wrap;">
            <select class="select filter-select" [(ngModel)]="statusFilter" aria-label="Filtrar por status">
              <option value="ALL">Todos os status</option>
              <option value="ACTIVE">Somente ativas</option>
              <option value="INACTIVE">Somente desativadas</option>
            </select>

            <select class="select filter-select" [(ngModel)]="roleFilter" aria-label="Filtrar por papel">
              <option value="ALL">Todos os perfis</option>
              @for (desc of roleDescriptors; track desc.role) {
                <option [value]="desc.role">{{ desc.label }}</option>
              }
            </select>
          </div>
        </div>
      </div>

      <!-- Accounts Table -->
      <div class="card table-card">
        @if (accountFacade.loading() && accountFacade.accounts().length === 0) {
          <div class="empty-state">Carregando contas...</div>
        } @else if (filteredAccounts().length === 0) {
          <div class="empty-state">
            <span class="material-symbols-outlined" style="font-size: 36px; opacity: 0.45;">group_off</span>
            <div style="font-weight: 600; margin-top: 8px;">
              {{ accountFacade.accounts().length === 0 ? 'Nenhuma conta cadastrada ainda' : 'Nenhuma conta corresponde aos filtros' }}
            </div>
            <p class="muted" style="font-size: 13px; max-width: 420px; margin: 4px auto 14px;">
              {{
                accountFacade.accounts().length === 0
                  ? 'Crie sua primeira conta de administrador para habilitar sessões reais com JWT e aprovação 4-Eyes entre usuários distintos.'
                  : 'Tente limpar a busca ou alterar os filtros de perfil e status.'
              }}
            </p>
            @if (accountFacade.accounts().length === 0) {
              <button type="button" class="btn btn-primary btn-sm" (click)="openCreateModal()">
                <span class="material-symbols-outlined" style="font-size: 16px;">person_add</span>
                Criar Primeira Conta
              </button>
            }
          </div>
        } @else {
          <div class="table-scroll">
            <table class="accounts-table">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>E-mail</th>
                  <th>Perfis RBAC</th>
                  <th>Status</th>
                  <th>Último Login</th>
                  <th style="text-align: right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (account of filteredAccounts(); track account.id) {
                  <tr>
                    <td>
                      <div class="user-cell">
                        <span class="user-avatar" [class.avatar-inactive]="!account.active">
                          {{ initials(account.fullName) }}
                        </span>
                        <div>
                          <div class="row" style="gap: 6px; align-items: center;">
                            <strong style="font-size: 13.5px;">{{ account.fullName }}</strong>
                            @if (accountFacade.currentAccount()?.id === account.id) {
                              <span class="you-pill">VOCÊ</span>
                            }
                          </div>
                          <div class="muted mono" style="font-size: 12px;">&#64;{{ account.username }}</div>
                        </div>
                      </div>
                    </td>
                    <td class="mono" style="font-size: 12.5px;">{{ account.email }}</td>
                    <td>
                      <div class="row" style="gap: 5px; flex-wrap: wrap;">
                        @for (role of account.roles; track role) {
                          <span class="badge mono" [ngClass]="roleBadgeClass(role)" style="font-size: 10.5px;">
                            {{ role }}
                          </span>
                        }
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="status-chip"
                        [class.status-active]="account.active"
                        [class.status-disabled]="!account.active"
                        [disabled]="accountFacade.saving()"
                        (click)="toggleActive(account)"
                        [title]="account.active ? 'Clique para desativar' : 'Clique para reativar'"
                      >
                        <span class="status-dot"></span>
                        {{ account.active ? 'Ativa' : 'Desativada' }}
                      </button>
                    </td>
                    <td class="muted mono" style="font-size: 12px;">
                      {{ account.lastLoginAt ? formatDate(account.lastLoginAt) : 'Nunca acessou' }}
                    </td>
                    <td>
                      <div class="row" style="justify-content: flex-end; gap: 6px;">
                        <button
                          type="button"
                          class="icon-btn"
                          title="Editar conta e perfis"
                          (click)="openEditModal(account)"
                        >
                          <span class="material-symbols-outlined" style="font-size: 17px;">edit</span>
                        </button>
                        <button
                          type="button"
                          class="icon-btn"
                          title="Redefinir senha"
                          (click)="openResetPasswordModal(account)"
                        >
                          <span class="material-symbols-outlined" style="font-size: 17px;">key</span>
                        </button>
                        <button
                          type="button"
                          class="icon-btn icon-btn-danger"
                          title="Excluir conta"
                          (click)="confirmDelete(account)"
                        >
                          <span class="material-symbols-outlined" style="font-size: 17px;">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>

    <!-- Modal: Criar Conta -->
    @if (showCreateModal()) {
      <div class="modal-backdrop" (click)="closeAllModals()">
        <div class="modal-card card" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h2 class="modal-title">Criar Nova Conta</h2>
            <button type="button" class="icon-btn" (click)="closeAllModals()">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          @if (modalError()) {
            <div class="alert-error" style="margin-bottom: 12px;">{{ modalError() }}</div>
          }

          <form class="modal-form" (ngSubmit)="submitCreate()">
            <div class="form-grid-2">
              <div class="field">
                <label class="label">Nome Completo</label>
                <input class="input" name="cFullName" [(ngModel)]="createForm.fullName" placeholder="Ex.: Rafael Costa" required />
              </div>
              <div class="field">
                <label class="label">Usuário (login)</label>
                <input class="input mono" name="cUsername" [(ngModel)]="createForm.username" placeholder="ex.: rafael.costa" required />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="label">E-mail</label>
                <input class="input" type="email" name="cEmail" [(ngModel)]="createForm.email" placeholder="rafael@empresa.com" required />
              </div>
              <div class="field">
                <label class="label">Senha Inicial (mín. 8)</label>
                <input class="input" type="password" name="cPassword" [(ngModel)]="createForm.password" placeholder="Mínimo 8 caracteres" required />
              </div>
            </div>

            <div class="field">
              <label class="label">Perfis de Acesso (RBAC)</label>
              <div class="roles-grid">
                @for (desc of roleDescriptors; track desc.role) {
                  <label class="role-option" [class.role-option-on]="createRoles().has(desc.role)">
                    <input
                      type="checkbox"
                      [checked]="createRoles().has(desc.role)"
                      (change)="toggleCreateRole(desc.role)"
                    />
                    <div>
                      <span class="badge mono" [ngClass]="desc.badgeClass" style="font-size: 10.5px;">{{ desc.label }}</span>
                      <div class="muted" style="font-size: 11.5px; margin-top: 3px;">{{ desc.description }}</div>
                    </div>
                  </label>
                }
              </div>
            </div>

            <label class="checkbox-inline">
              <input type="checkbox" name="cActive" [(ngModel)]="createForm.active" />
              <span>Conta ativa imediatamente após a criação</span>
            </label>

            <div class="modal-actions">
              <button type="button" class="btn btn-sm" (click)="closeAllModals()">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-sm" [disabled]="accountFacade.saving()">
                {{ accountFacade.saving() ? 'Criando...' : 'Criar Conta' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal: Editar Conta -->
    @if (editingAccount(); as target) {
      <div class="modal-backdrop" (click)="closeAllModals()">
        <div class="modal-card card" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div>
              <h2 class="modal-title">Editar Conta</h2>
              <div class="muted mono" style="font-size: 12px;">&#64;{{ target.username }}</div>
            </div>
            <button type="button" class="icon-btn" (click)="closeAllModals()">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          @if (modalError()) {
            <div class="alert-error" style="margin-bottom: 12px;">{{ modalError() }}</div>
          }

          <form class="modal-form" (ngSubmit)="submitEdit(target)">
            <div class="form-grid-2">
              <div class="field">
                <label class="label">Nome Completo</label>
                <input class="input" name="eFullName" [(ngModel)]="editForm.fullName" required />
              </div>
              <div class="field">
                <label class="label">E-mail</label>
                <input class="input" type="email" name="eEmail" [(ngModel)]="editForm.email" required />
              </div>
            </div>

            <div class="field">
              <label class="label">Perfis de Acesso (RBAC)</label>
              <div class="roles-grid">
                @for (desc of roleDescriptors; track desc.role) {
                  <label class="role-option" [class.role-option-on]="editRoles().has(desc.role)">
                    <input
                      type="checkbox"
                      [checked]="editRoles().has(desc.role)"
                      (change)="toggleEditRole(desc.role)"
                    />
                    <div>
                      <span class="badge mono" [ngClass]="desc.badgeClass" style="font-size: 10.5px;">{{ desc.label }}</span>
                      <div class="muted" style="font-size: 11.5px; margin-top: 3px;">{{ desc.description }}</div>
                    </div>
                  </label>
                }
              </div>
            </div>

            <label class="checkbox-inline">
              <input type="checkbox" name="eActive" [(ngModel)]="editForm.active" />
              <span>Conta ativa</span>
            </label>

            <div class="modal-actions">
              <button type="button" class="btn btn-sm" (click)="closeAllModals()">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-sm" [disabled]="accountFacade.saving()">
                {{ accountFacade.saving() ? 'Salvando...' : 'Salvar Alterações' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal: Redefinir Senha -->
    @if (resettingAccount(); as target) {
      <div class="modal-backdrop" (click)="closeAllModals()">
        <div class="modal-card modal-sm card" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div>
              <h2 class="modal-title">Redefinir Senha</h2>
              <div class="muted mono" style="font-size: 12px;">{{ target.fullName }} (&#64;{{ target.username }})</div>
            </div>
            <button type="button" class="icon-btn" (click)="closeAllModals()">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          @if (modalError()) {
            <div class="alert-error" style="margin-bottom: 12px;">{{ modalError() }}</div>
          }

          <form class="modal-form" (ngSubmit)="submitResetPassword(target)">
            <div class="field">
              <label class="label">Nova Senha (mín. 8 caracteres)</label>
              <input class="input" type="password" name="newPw" [(ngModel)]="resetNewPassword" required />
            </div>
            <div class="field">
              <label class="label">Confirmar Nova Senha</label>
              <input class="input" type="password" name="confirmPw" [(ngModel)]="resetConfirmPassword" required />
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-sm" (click)="closeAllModals()">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-sm" [disabled]="accountFacade.saving()">
                {{ accountFacade.saving() ? 'Atualizando...' : 'Atualizar Senha' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal: Confirmar Exclusão -->
    @if (deletingAccount(); as target) {
      <div class="modal-backdrop" (click)="closeAllModals()">
        <div class="modal-card modal-sm card" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h2 class="modal-title">Excluir Conta</h2>
            <button type="button" class="icon-btn" (click)="closeAllModals()">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <p style="font-size: 13.5px; line-height: 1.5; margin: 0 0 16px;">
            Tem certeza que deseja excluir permanentemente a conta <strong>{{ target.fullName }}</strong>
            (<code class="mono">&#64;{{ target.username }}</code>)? Essa ação não pode ser desfeita.
          </p>

          <div class="modal-actions">
            <button type="button" class="btn btn-sm" (click)="closeAllModals()">Cancelar</button>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              [disabled]="accountFacade.saving()"
              (click)="executeDelete(target)"
            >
              {{ accountFacade.saving() ? 'Excluindo...' : 'Confirmar Exclusão' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .accounts-page {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .page-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .page-title {
      font-family: var(--font-display);
      font-size: 22px;
      font-weight: 700;
      margin: 0;
      letter-spacing: -0.02em;
    }
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
    }
    .kpi-card {
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .kpi-label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
    }
    .kpi-val {
      font-family: var(--font-display);
      font-size: 26px;
      font-weight: 700;
      line-height: 1.15;
    }
    .filter-card {
      padding: 12px 16px;
    }
    .filter-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .search-box {
      flex: 1;
      min-width: 220px;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 9px;
      background: var(--bg-input);
      border: 1px solid var(--border-subtle);
    }
    .search-input {
      border: none;
      background: transparent;
      color: var(--text-primary);
      font-size: 13px;
      width: 100%;
      outline: none;
    }
    .filter-select {
      width: auto;
      min-width: 155px;
      font-size: 12.5px;
      padding: 6px 10px;
    }
    .table-card {
      padding: 0;
      overflow: hidden;
    }
    .table-scroll {
      overflow-x: auto;
    }
    .accounts-table {
      width: 100%;
      border-collapse: collapse;
    }
    .accounts-table th {
      text-align: left;
      padding: 11px 16px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--text-secondary);
      background: var(--bg-surface-low);
      border-bottom: 1px solid var(--border-subtle);
    }
    .accounts-table td {
      padding: 13px 16px;
      border-bottom: 1px solid var(--border-subtle);
      vertical-align: middle;
    }
    .accounts-table tbody tr:last-child td {
      border-bottom: none;
    }
    .accounts-table tbody tr:hover {
      background: var(--bg-surface-low);
    }
    .user-cell {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .user-avatar {
      width: 34px;
      height: 34px;
      border-radius: 9999px;
      background: var(--accent);
      color: var(--on-accent);
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 12px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .avatar-inactive {
      background: var(--border-strong);
      color: var(--text-secondary);
    }
    .you-pill {
      font-size: 9.5px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 9999px;
      background: var(--accent-soft);
      color: var(--accent);
    }
    .status-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }
    .status-active {
      color: var(--success);
    }
    .status-active .status-dot {
      background: var(--success);
    }
    .status-disabled {
      color: var(--text-secondary);
    }
    .status-disabled .status-dot {
      background: var(--border-strong);
    }
    .icon-btn {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: border-color 0.12s ease, color 0.12s ease, background 0.12s ease;
    }
    .icon-btn:hover {
      border-color: var(--accent);
      color: var(--accent);
      background: var(--bg-surface-low);
    }
    .icon-btn-danger:hover {
      border-color: var(--danger);
      color: var(--danger);
    }
    .empty-state {
      text-align: center;
      padding: 44px 20px;
    }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 80;
      background: rgba(9, 14, 12, 0.55);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-card {
      width: 100%;
      max-width: 580px;
      padding: 22px;
      border-radius: 14px;
      max-height: 90vh;
      overflow-y: auto;
    }
    .modal-sm {
      max-width: 430px;
    }
    .modal-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .modal-title {
      font-family: var(--font-display);
      font-size: 17px;
      font-weight: 700;
      margin: 0;
    }
    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .form-grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .label {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .roles-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .role-option {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 10px;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      cursor: pointer;
    }
    .role-option-on {
      border-color: var(--accent);
      background: var(--accent-soft);
    }
    .checkbox-inline {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      cursor: pointer;
    }
    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
    }
    @media (max-width: 980px) {
      .kpi-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 600px) {
      .kpi-row,
      .form-grid-2,
      .roles-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class AccountsPage implements OnInit {
  readonly accountFacade = inject(AccountFacade);
  readonly roleDescriptors: RoleDescriptor[] = ROLE_DESCRIPTORS;

  searchTerm = '';
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';
  roleFilter: 'ALL' | YggdrasilRole = 'ALL';

  readonly showCreateModal = signal(false);
  readonly editingAccount = signal<UserAccount | null>(null);
  readonly resettingAccount = signal<UserAccount | null>(null);
  readonly deletingAccount = signal<UserAccount | null>(null);
  readonly modalError = signal<string | null>(null);

  createForm = {
    username: '',
    email: '',
    fullName: '',
    password: '',
    active: true,
  };
  readonly createRoles = signal<Set<YggdrasilRole>>(new Set<YggdrasilRole>(['AUTHOR']));

  editForm = {
    email: '',
    fullName: '',
    active: true,
  };
  readonly editRoles = signal<Set<YggdrasilRole>>(new Set<YggdrasilRole>());

  resetNewPassword = '';
  resetConfirmPassword = '';

  readonly activeCount = computed(
    () => this.accountFacade.accounts().filter((a) => a.active).length
  );
  readonly adminCount = computed(
    () =>
      this.accountFacade
        .accounts()
        .filter((a) => a.active && a.roles.includes('ADMIN')).length
  );
  readonly approverCount = computed(
    () =>
      this.accountFacade
        .accounts()
        .filter((a) => a.active && (a.roles.includes('APPROVER') || a.roles.includes('ADMIN')))
        .length
  );

  filteredAccounts(): UserAccount[] {
    const query = this.searchTerm.trim().toLowerCase();
    return this.accountFacade.accounts().filter((account) => {
      if (this.statusFilter === 'ACTIVE' && !account.active) return false;
      if (this.statusFilter === 'INACTIVE' && account.active) return false;
      if (this.roleFilter !== 'ALL' && !account.roles.includes(this.roleFilter)) return false;
      if (!query) return true;
      return (
        account.username.toLowerCase().includes(query) ||
        account.fullName.toLowerCase().includes(query) ||
        account.email.toLowerCase().includes(query)
      );
    });
  }

  async ngOnInit(): Promise<void> {
    await this.accountFacade.loadAccounts();
  }

  openCreateModal(): void {
    this.closeAllModals();
    this.createForm = { username: '', email: '', fullName: '', password: '', active: true };
    const defaultRoles: YggdrasilRole[] =
      this.accountFacade.accounts().length === 0 ? ['ADMIN', 'APPROVER', 'AUTHOR'] : ['AUTHOR'];
    this.createRoles.set(new Set<YggdrasilRole>(defaultRoles));
    this.showCreateModal.set(true);
  }

  openEditModal(account: UserAccount): void {
    this.closeAllModals();
    this.editForm = {
      email: account.email,
      fullName: account.fullName,
      active: account.active,
    };
    this.editRoles.set(new Set<YggdrasilRole>(account.roles));
    this.editingAccount.set(account);
  }

  openResetPasswordModal(account: UserAccount): void {
    this.closeAllModals();
    this.resetNewPassword = '';
    this.resetConfirmPassword = '';
    this.resettingAccount.set(account);
  }

  confirmDelete(account: UserAccount): void {
    this.closeAllModals();
    this.deletingAccount.set(account);
  }

  closeAllModals(): void {
    this.showCreateModal.set(false);
    this.editingAccount.set(null);
    this.resettingAccount.set(null);
    this.deletingAccount.set(null);
    this.modalError.set(null);
  }

  toggleCreateRole(role: YggdrasilRole): void {
    const next = new Set(this.createRoles());
    if (next.has(role)) {
      if (next.size > 1) next.delete(role);
    } else {
      next.add(role);
    }
    this.createRoles.set(next);
  }

  toggleEditRole(role: YggdrasilRole): void {
    const next = new Set(this.editRoles());
    if (next.has(role)) {
      if (next.size > 1) next.delete(role);
    } else {
      next.add(role);
    }
    this.editRoles.set(next);
  }

  async submitCreate(): Promise<void> {
    this.modalError.set(null);
    if (this.createForm.password.length < 8) {
      this.modalError.set('A senha inicial deve ter pelo menos 8 caracteres.');
      return;
    }
    const ok = await this.accountFacade.createAccount({
      username: this.createForm.username.trim(),
      email: this.createForm.email.trim(),
      fullName: this.createForm.fullName.trim(),
      password: this.createForm.password,
      roles: Array.from(this.createRoles()),
      active: this.createForm.active,
    });
    if (ok) {
      this.closeAllModals();
    } else {
      this.modalError.set(this.accountFacade.error());
    }
  }

  async submitEdit(account: UserAccount): Promise<void> {
    this.modalError.set(null);
    const ok = await this.accountFacade.updateAccount(account.id, {
      email: this.editForm.email.trim(),
      fullName: this.editForm.fullName.trim(),
      roles: Array.from(this.editRoles()),
      active: this.editForm.active,
    });
    if (ok) {
      this.closeAllModals();
    } else {
      this.modalError.set(this.accountFacade.error());
    }
  }

  async submitResetPassword(account: UserAccount): Promise<void> {
    this.modalError.set(null);
    if (this.resetNewPassword.length < 8) {
      this.modalError.set('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (this.resetNewPassword !== this.resetConfirmPassword) {
      this.modalError.set('A confirmação de senha não confere.');
      return;
    }
    const ok = await this.accountFacade.resetPassword(account.id, this.resetNewPassword);
    if (ok) {
      this.closeAllModals();
    } else {
      this.modalError.set(this.accountFacade.error());
    }
  }

  async toggleActive(account: UserAccount): Promise<void> {
    await this.accountFacade.updateAccount(account.id, {
      email: account.email,
      fullName: account.fullName,
      roles: account.roles,
      active: !account.active,
    });
  }

  async executeDelete(account: UserAccount): Promise<void> {
    const ok = await this.accountFacade.deleteAccount(account);
    if (ok) {
      this.closeAllModals();
    }
  }

  roleBadgeClass(role: YggdrasilRole): string {
    return this.roleDescriptors.find((r) => r.role === role)?.badgeClass ?? 'badge-info';
  }

  initials(name: string): string {
    return (
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || 'US'
    );
  }

  formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }
}
