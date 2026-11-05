import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  AuthenticationStatus,
  CreateUserAccountRequest,
  LoginRequest,
  RegisterAccountRequest,
  UpdateUserAccountRequest,
  UserAccount,
} from '../domain/account.models';
import { AccountApiGateway } from '../infrastructure/account-api.gateway';
import { clearStoredSession } from '../infrastructure/auth.interceptor';
import { SecurityFacade } from './security.facade';
import { ToastService } from './toast.service';

const ACCOUNT_STORAGE_KEY = 'yggdrasil.currentAccount';

function readStoredAccount(): UserAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UserAccount) : null;
  } catch {
    return null;
  }
}

function writeStoredAccount(account: UserAccount | null): void {
  if (account) {
    localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
  } else {
    localStorage.removeItem(ACCOUNT_STORAGE_KEY);
  }
}

@Injectable({ providedIn: 'root' })
export class AccountFacade {
  private readonly gateway = inject(AccountApiGateway);
  private readonly securityFacade = inject(SecurityFacade);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly accounts = signal<UserAccount[]>([]);
  readonly currentAccount = signal<UserAccount | null>(readStoredAccount());
  readonly authStatus = signal<AuthenticationStatus | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly isAuthenticated = computed(() => Boolean(this.securityFacade.bearerToken()));

  async loadAuthStatus(): Promise<AuthenticationStatus | null> {
    try {
      const status = await firstValueFrom(this.gateway.getStatus());
      this.authStatus.set(status);
      return status;
    } catch {
      return null;
    }
  }

  async restoreSession(): Promise<boolean> {
    if (!this.securityFacade.bearerToken()) {
      this.currentAccount.set(null);
      return false;
    }
    try {
      const account = await firstValueFrom(this.gateway.getCurrentAccount());
      writeStoredAccount(account);
      this.currentAccount.set(account);
      await this.securityFacade.loadPrincipal();
      return true;
    } catch {
      clearStoredSession();
      this.currentAccount.set(null);
      await this.securityFacade.updateBearerToken('');
      return false;
    }
  }

  async register(request: RegisterAccountRequest): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(this.gateway.register(request));
      writeStoredAccount(response.account);
      this.currentAccount.set(response.account);
      await this.securityFacade.updateBearerToken(response.accessToken);
      this.toast.success(
        'Conta criada e autenticada',
        `Bem-vindo, ${response.account.fullName} (@${response.account.username}).`
      );
      return true;
    } catch (err: any) {
      const detail = err?.error?.detail ?? 'Não foi possível criar a conta.';
      this.error.set(detail);
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async login(request: LoginRequest): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(this.gateway.login(request));
      writeStoredAccount(response.account);
      this.currentAccount.set(response.account);
      await this.securityFacade.updateBearerToken(response.accessToken);
      this.toast.success(
        'Sessão iniciada',
        `Conectado como ${response.account.fullName} (@${response.account.username}).`
      );
      return true;
    } catch (err: any) {
      const detail = err?.error?.detail ?? 'Credenciais inválidas ou conta desativada.';
      this.error.set(detail);
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async logout(): Promise<void> {
    clearStoredSession();
    this.currentAccount.set(null);
    this.accounts.set([]);
    await this.securityFacade.updateBearerToken('');
    this.toast.info('Sessão encerrada', 'Faça login novamente para acessar a plataforma.');
    void this.router.navigate(['/']);
  }

  async loadAccounts(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await firstValueFrom(this.gateway.listAccounts());
      this.accounts.set(list);
      const current = this.currentAccount();
      if (current) {
        const refreshed = list.find((a) => a.id === current.id);
        if (refreshed) {
          writeStoredAccount(refreshed);
          this.currentAccount.set(refreshed);
        }
      }
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao carregar contas de usuário.');
    } finally {
      this.loading.set(false);
    }
  }

  async createAccount(request: CreateUserAccountRequest): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await firstValueFrom(this.gateway.createAccount(request));
      this.toast.success('Conta criada', `Usuário @${created.username} adicionado com sucesso.`);
      await this.loadAccounts();
      return true;
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao criar conta de usuário.');
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async updateAccount(accountId: string, request: UpdateUserAccountRequest): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(this.gateway.updateAccount(accountId, request));
      this.toast.success('Conta atualizada', `Alterações salvas para @${updated.username}.`);
      await this.loadAccounts();
      return true;
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao atualizar conta.');
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async resetPassword(accountId: string, newPassword: string): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.resetPassword(accountId, { newPassword }));
      this.toast.success('Senha redefinida', 'A nova senha já está ativa para login.');
      return true;
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao redefinir senha.');
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async deleteAccount(account: UserAccount): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.deleteAccount(account.id));
      if (this.currentAccount()?.id === account.id) {
        await this.logout();
        return true;
      }
      this.toast.success('Conta removida', `Usuário @${account.username} excluído.`);
      await this.loadAccounts();
      return true;
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao excluir conta.');
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
