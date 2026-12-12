import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AccountFacade } from '../../application/account.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { MetadataFacade } from '../../application/metadata.facade';
import { ThemeService } from '../../application/theme.service';

@Component({
  selector: 'ygg-auth-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="auth-stage">
      <div class="auth-topbar">
        <div class="auth-brand">
          <div class="auth-logo-box">
            <svg width="38" height="38" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <defs>
                <linearGradient id="authAppBg" x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#10B981" />
                  <stop offset="48%" stop-color="#0B6E4F" />
                  <stop offset="100%" stop-color="#052E22" />
                </linearGradient>
                <linearGradient id="authStem" x1="32" y1="13" x2="32" y2="52" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#FFFFFF" />
                  <stop offset="100%" stop-color="#A7F3D0" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#authAppBg)" />
              <rect x="3" y="3" width="58" height="58" rx="14" stroke="rgba(255,255,255,0.24)" stroke-width="1.5" />
              <path d="M 32 49 V 17" stroke="url(#authStem)" stroke-width="3.6" stroke-linecap="round" />
              <path d="M 32 35 C 25 33, 20 29, 18 22" stroke="url(#authStem)" stroke-width="3.4" stroke-linecap="round" />
              <path d="M 32 35 C 39 33, 44 29, 46 22" stroke="url(#authStem)" stroke-width="3.4" stroke-linecap="round" />
              <polygon points="32,45 36,49 32,53 28,49" fill="#6EE7B7" />
              <circle cx="18" cy="21" r="4.2" fill="#FFFFFF" />
              <circle cx="46" cy="21" r="4.2" fill="#FFFFFF" />
              <circle cx="32" cy="15.5" r="4.6" fill="#FFFFFF" />
            </svg>
          </div>
          <div>
            <div class="auth-brand-title">Yggdrasil</div>
            <div class="muted" style="font-size: 11.5px;">Real-Time Decision &amp; Profiling Engine</div>
          </div>
        </div>

        <button type="button" class="btn btn-sm" (click)="themeService.toggle()">
          <span class="material-symbols-outlined" style="font-size: 16px;">
            {{ themeService.isDark() ? 'light_mode' : 'dark_mode' }}
          </span>
          <span>{{ themeService.isDark() ? 'Claro' : 'Escuro' }}</span>
        </button>
      </div>

      <div class="auth-card card">
        <div class="auth-header">
          <div class="auth-badge">
            <span class="material-symbols-outlined" style="font-size: 20px;">
              {{ mode() === 'login' ? 'lock' : 'person_add' }}
            </span>
          </div>
          <div>
            <h1 class="auth-title">
              {{ mode() === 'login' ? 'Entrar na Plataforma' : (firstSetup() ? 'Criar Conta de Administrador' : 'Criar Nova Conta') }}
            </h1>
            <p class="muted" style="font-size: 13px; margin: 3px 0 0;">
              {{
                mode() === 'login'
                  ? 'Acesse com seu usuário ou e-mail para gerenciar Mandators, Regras e Governança 4-Eyes.'
                  : firstSetup()
                    ? 'Nenhuma conta cadastrada ainda. Esta primeira conta receberá acesso ADMIN completo automaticamente.'
                    : 'Cadastre uma nova conta com perfil AUTHOR para criar modelos e testar regras.'
              }}
            </p>
          </div>
        </div>

        @if (firstSetup() && mode() === 'login') {
          <div class="first-setup-banner">
            <span class="material-symbols-outlined" style="font-size: 18px; color: var(--accent);">auto_awesome</span>
            <div style="flex: 1;">
              <div>
                <strong>Primeiro acesso:</strong> ainda não há nenhuma conta cadastrada na plataforma.
              </div>
              <button
                type="button"
                class="btn btn-xs"
                style="margin-top: 8px;"
                (click)="switchMode('register')"
              >
                Criar primeira conta de Administrador →
              </button>
            </div>
          </div>
        } @else if (firstSetup() && mode() === 'register') {
          <div class="first-setup-banner">
            <span class="material-symbols-outlined" style="font-size: 18px; color: var(--accent);">auto_awesome</span>
            <span>
              <strong>Primeiro acesso:</strong> esta conta receberá automaticamente o perfil <strong>ADMIN</strong> completo.
            </span>
          </div>
        }

        @if (accountFacade.currentAccount(); as activeUser) {
          <div class="active-session-box">
            <div class="row" style="justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
              <div class="row" style="gap: 10px; align-items: center;">
                <span class="session-avatar">{{ initials(activeUser.fullName) }}</span>
                <div>
                  <div style="font-weight: 700; font-size: 13.5px;">{{ activeUser.fullName }}</div>
                  <div class="muted mono" style="font-size: 12px;">
                    &#64;{{ activeUser.username }} · {{ activeUser.email }}
                  </div>
                </div>
              </div>
              <div class="row" style="gap: 6px; flex-wrap: wrap;">
                @for (role of activeUser.roles; track role) {
                  <span class="badge badge-champion mono" style="font-size: 10.5px;">{{ role }}</span>
                }
              </div>
            </div>
            <div class="row" style="gap: 8px; margin-top: 12px; flex-wrap: wrap;">
              <a routerLink="/" class="btn btn-primary btn-sm">Ir para a Plataforma</a>
              <a routerLink="/accounts" class="btn btn-sm">Gerenciar Contas</a>
              <button type="button" class="btn btn-sm" (click)="logout()">
                <span class="material-symbols-outlined" style="font-size: 16px;">logout</span>
                Sair
              </button>
            </div>
          </div>
        }

        <div class="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            class="auth-tab"
            [class.auth-tab-active]="mode() === 'login'"
            (click)="switchMode('login')"
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">login</span>
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            class="auth-tab"
            [class.auth-tab-active]="mode() === 'register'"
            (click)="switchMode('register')"
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">person_add</span>
            Criar Conta
          </button>
        </div>

        @if (localError() || accountFacade.error()) {
          <div class="alert-error" style="margin-bottom: 14px;">
            {{ localError() || accountFacade.error() }}
          </div>
        }

        @if (mode() === 'login') {
          <form class="auth-form" (ngSubmit)="submitLogin()">
            <div class="field">
              <label class="label" for="login-identifier">Usuário ou E-mail</label>
              <input
                id="login-identifier"
                name="identifier"
                class="input"
                type="text"
                autocomplete="username"
                [(ngModel)]="loginIdentifier"
                placeholder="ex.: admin.risco ou voce@empresa.com"
                required
              />
            </div>

            <div class="field">
              <label class="label" for="login-password">Senha</label>
              <div class="password-wrap">
                <input
                  id="login-password"
                  name="password"
                  class="input"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  [(ngModel)]="loginPassword"
                  placeholder="Digite sua senha"
                  required
                />
                <button
                  type="button"
                  class="pw-toggle"
                  (click)="showPassword.set(!showPassword())"
                  [title]="showPassword() ? 'Ocultar senha' : 'Mostrar senha'"
                >
                  <span class="material-symbols-outlined" style="font-size: 18px;">
                    {{ showPassword() ? 'visibility_off' : 'visibility' }}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              class="btn btn-primary auth-submit"
              [disabled]="accountFacade.saving()"
            >
              <span class="material-symbols-outlined" style="font-size: 18px;">login</span>
              {{ accountFacade.saving() ? 'Autenticando...' : 'Entrar na Plataforma' }}
            </button>

            <div class="auth-switch-hint">
              <span class="muted">Ainda não tem conta?</span>
              <button type="button" class="link-btn" (click)="switchMode('register')">Criar conta</button>
            </div>
          </form>
        } @else {
          <form class="auth-form" (ngSubmit)="submitRegister()">
            <div class="form-grid-2">
              <div class="field">
                <label class="label" for="reg-fullname">Nome Completo</label>
                <input
                  id="reg-fullname"
                  name="fullName"
                  class="input"
                  type="text"
                  autocomplete="name"
                  [(ngModel)]="regFullName"
                  placeholder="Ex.: Mariana Silva"
                  required
                />
              </div>

              <div class="field">
                <label class="label" for="reg-username">Nome de Usuário</label>
                <input
                  id="reg-username"
                  name="username"
                  class="input mono"
                  type="text"
                  autocomplete="username"
                  [(ngModel)]="regUsername"
                  placeholder="ex.: mariana.silva"
                  required
                />
              </div>
            </div>

            <div class="field">
              <label class="label" for="reg-email">E-mail Corporativo</label>
              <input
                id="reg-email"
                name="email"
                class="input"
                type="email"
                autocomplete="email"
                [(ngModel)]="regEmail"
                placeholder="nome@empresa.com"
                required
              />
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="label" for="reg-password">Senha (mín. 8 caracteres)</label>
                <div class="password-wrap">
                  <input
                    id="reg-password"
                    name="regPassword"
                    class="input"
                    [type]="showPassword() ? 'text' : 'password'"
                    autocomplete="new-password"
                    [(ngModel)]="regPassword"
                    placeholder="Mínimo 8 caracteres"
                    required
                  />
                  <button
                    type="button"
                    class="pw-toggle"
                    (click)="showPassword.set(!showPassword())"
                    [title]="showPassword() ? 'Ocultar senha' : 'Mostrar senha'"
                  >
                    <span class="material-symbols-outlined" style="font-size: 18px;">
                      {{ showPassword() ? 'visibility_off' : 'visibility' }}
                    </span>
                  </button>
                </div>
              </div>

              <div class="field">
                <label class="label" for="reg-confirm">Confirmar Senha</label>
                <input
                  id="reg-confirm"
                  name="regConfirmPassword"
                  class="input"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="new-password"
                  [(ngModel)]="regConfirmPassword"
                  placeholder="Repita a senha"
                  required
                />
              </div>
            </div>

            <div class="bootstrap-hint">
              <span class="material-symbols-outlined" style="font-size: 18px; color: var(--accent);">verified_user</span>
              <span>
                Autenticação segura com <strong>PBKDF2-HMAC-SHA256</strong> (120.000 iterações) e sessão via token JWT <strong>HS256</strong>.
              </span>
            </div>

            <button
              type="submit"
              class="btn btn-primary auth-submit"
              [disabled]="accountFacade.saving()"
            >
              <span class="material-symbols-outlined" style="font-size: 18px;">person_add</span>
              {{ accountFacade.saving() ? 'Criando conta...' : 'Criar Conta e Entrar' }}
            </button>
          </form>
        }
      </div>
    </div>
  `,
  styles: [`
    .auth-stage {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px 40px;
      position: relative;
    }
    .auth-topbar {
      width: 100%;
      max-width: 540px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 18px;
    }
    .auth-brand {
      display: flex;
      align-items: center;
      gap: 11px;
    }
    .auth-logo-box {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      box-shadow: 0 4px 12px rgba(6, 78, 59, 0.28);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .auth-brand-title {
      font-family: var(--font-display);
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.1;
    }
    .auth-card {
      width: 100%;
      max-width: 540px;
      padding: 28px;
      border-radius: 16px;
    }
    .auth-header {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      margin-bottom: 18px;
    }
    .auth-badge {
      width: 42px;
      height: 42px;
      border-radius: 12px;
      background: var(--accent-soft);
      color: var(--accent);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .auth-title {
      font-family: var(--font-display);
      font-size: 21px;
      font-weight: 700;
      margin: 0;
      letter-spacing: -0.02em;
    }
    .first-setup-banner {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 11px 13px;
      border-radius: 10px;
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      font-size: 12.5px;
      line-height: 1.45;
      margin-bottom: 16px;
    }
    .active-session-box {
      padding: 14px;
      border-radius: 12px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      margin-bottom: 18px;
    }
    .session-avatar {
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
    .auth-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 4px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      margin-bottom: 20px;
    }
    .auth-tab {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 9px 12px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
    }
    .auth-tab:hover {
      color: var(--text-primary);
    }
    .auth-tab-active {
      background: var(--bg-surface);
      color: var(--accent);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }
    .auth-form {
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
    .password-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .password-wrap .input {
      padding-right: 38px;
      width: 100%;
    }
    .pw-toggle {
      position: absolute;
      right: 8px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
    }
    .pw-toggle:hover {
      color: var(--text-primary);
    }
    .bootstrap-hint {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      color: var(--text-secondary);
      line-height: 1.45;
    }
    .auth-submit {
      width: 100%;
      justify-content: center;
      padding: 11px 16px;
      margin-top: 4px;
    }
    .auth-switch-hint {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 12.5px;
      margin-top: 2px;
    }
    .link-btn {
      border: none;
      background: transparent;
      color: var(--accent);
      font-weight: 600;
      font-size: 12.5px;
      cursor: pointer;
      padding: 0;
    }
    .link-btn:hover {
      text-decoration: underline;
    }
    @media (max-width: 560px) {
      .form-grid-2 {
        grid-template-columns: 1fr;
      }
      .auth-card {
        padding: 20px;
      }
    }
  `],
})
export class AuthPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly accountFacade = inject(AccountFacade);
  private readonly metadataFacade = inject(MetadataFacade);
  private readonly mandatorFacade = inject(MandatorFacade);
  readonly themeService = inject(ThemeService);

  readonly mode = signal<'login' | 'register'>('login');
  readonly firstSetup = signal(false);
  readonly showPassword = signal(false);
  readonly localError = signal<string | null>(null);

  loginIdentifier = '';
  loginPassword = '';

  regFullName = '';
  regUsername = '';
  regEmail = '';
  regPassword = '';
  regConfirmPassword = '';

  async ngOnInit(): Promise<void> {
    this.accountFacade.error.set(null);
    const requestedMode = this.route.snapshot.queryParamMap.get('mode');
    if (requestedMode === 'register') {
      this.mode.set('register');
    } else {
      this.mode.set('login');
    }
    const status = await this.accountFacade.loadAuthStatus();
    if (status && !status.hasAccounts) {
      this.firstSetup.set(true);
    }
  }

  switchMode(next: 'login' | 'register'): void {
    this.mode.set(next);
    this.localError.set(null);
    this.accountFacade.error.set(null);
  }

  async submitLogin(): Promise<void> {
    this.localError.set(null);
    if (!this.loginIdentifier.trim() || !this.loginPassword) {
      this.localError.set('Informe usuário/e-mail e senha.');
      return;
    }
    const ok = await this.accountFacade.login({
      identifier: this.loginIdentifier.trim(),
      password: this.loginPassword,
    });
    if (ok) {
      this.loginPassword = '';
      await this.bootstrapAndNavigate();
    }
  }

  async submitRegister(): Promise<void> {
    this.localError.set(null);
    if (!this.regFullName.trim() || !this.regUsername.trim() || !this.regEmail.trim()) {
      this.localError.set('Preencha nome completo, usuário e e-mail.');
      return;
    }
    if (this.regPassword.length < 8) {
      this.localError.set('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (this.regPassword !== this.regConfirmPassword) {
      this.localError.set('A confirmação de senha não confere.');
      return;
    }
    const ok = await this.accountFacade.register({
      fullName: this.regFullName.trim(),
      username: this.regUsername.trim(),
      email: this.regEmail.trim(),
      password: this.regPassword,
    });
    if (ok) {
      this.regPassword = '';
      this.regConfirmPassword = '';
      await this.bootstrapAndNavigate();
    }
  }

  private async bootstrapAndNavigate(): Promise<void> {
    await Promise.all([
      this.metadataFacade.bootstrap(),
      this.mandatorFacade.loadAll(),
    ]);
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/login') && !returnUrl.startsWith('/auth')) {
      void this.router.navigateByUrl(returnUrl);
      return;
    }
    if (this.mandatorFacade.mandators().length === 0) {
      void this.router.navigate(['/wizard']);
      return;
    }
    void this.router.navigate(['/']);
  }

  async logout(): Promise<void> {
    await this.accountFacade.logout();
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
}
