import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { MetadataFacade } from './application/metadata.facade';
import { MandatorFacade } from './application/mandator.facade';
import { SecurityFacade } from './application/security.facade';
import { AccountFacade } from './application/account.facade';
import { ThemeService } from './application/theme.service';
import { I18nService } from './application/i18n.service';
import { SupportedLocale } from './domain/i18n.models';
import { ToastContainerComponent } from './ui/components/toast-container.component';
import { InfoTipComponent } from './ui/components/info-tip.component';
import { TranslatePipe } from './ui/components/translate.pipe';
import { AuthPage } from './ui/pages/auth.page';

@Component({
  selector: 'ygg-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ToastContainerComponent,
    InfoTipComponent,
    TranslatePipe,
    AuthPage,
  ],
  template: `
    @if (!accountFacade.isAuthenticated()) {
      <div class="auth-shell">
        <ygg-auth-page />
      </div>
    } @else {
    <div class="saas-shell" [class.sidebar-collapsed]="sidebarCollapsed()">
      <!-- Mobile Backdrop -->
      @if (mobileMenuOpen()) {
        <div class="mobile-backdrop" (click)="mobileMenuOpen.set(false)"></div>
      }

      <!-- Modern Grouped SaaS Sidebar -->
      <aside class="saas-sidebar" [class.mobile-open]="mobileMenuOpen()">
        <!-- Brand Header -->
        <div class="sb-brand-row">
          <a routerLink="/" class="ygg-brand" (click)="mobileMenuOpen.set(false)">
            <div class="ygg-logo-box">
              <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                  <linearGradient id="yggAppBg" x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#10B981" />
                    <stop offset="48%" stop-color="#0B6E4F" />
                    <stop offset="100%" stop-color="#052E22" />
                  </linearGradient>
                  <radialGradient id="yggAppGlow" cx="50%" cy="22%" r="58%">
                    <stop offset="0%" stop-color="#6EE7B7" stop-opacity="0.42" />
                    <stop offset="100%" stop-color="#052E22" stop-opacity="0" />
                  </radialGradient>
                  <linearGradient id="yggStemGrad" x1="32" y1="13" x2="32" y2="52" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#FFFFFF" />
                    <stop offset="100%" stop-color="#A7F3D0" />
                  </linearGradient>
                </defs>
                <!-- App Icon Squircle -->
                <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#yggAppBg)" />
                <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#yggAppGlow)" />
                <rect x="3" y="3" width="58" height="58" rx="14" stroke="rgba(255,255,255,0.24)" stroke-width="1.5" />
                <!-- Subtle Canopy Shield Ring -->
                <path d="M 15 24 C 15 14, 23 10, 32 10 C 41 10, 49 14, 49 24 C 49 34, 41 42, 32 45 C 23 42, 15 34, 15 24 Z" fill="rgba(167, 243, 208, 0.10)" stroke="rgba(167, 243, 208, 0.32)" stroke-width="1.2" />
                <!-- Geometric Yggdrasil Decision Tree Emblem -->
                <path d="M 32 49 V 17" stroke="url(#yggStemGrad)" stroke-width="3.6" stroke-linecap="round" />
                <path d="M 32 35 C 25 33, 20 29, 18 22" stroke="url(#yggStemGrad)" stroke-width="3.4" stroke-linecap="round" />
                <path d="M 32 35 C 39 33, 44 29, 46 22" stroke="url(#yggStemGrad)" stroke-width="3.4" stroke-linecap="round" />
                <!-- Root Base Anchor -->
                <polygon points="32,45 36,49 32,53 28,49" fill="#6EE7B7" />
                <!-- Luminous Decision Crown Nodes -->
                <circle cx="18" cy="21" r="4.2" fill="#FFFFFF" />
                <circle cx="18" cy="21" r="6.8" stroke="#A7F3D0" stroke-opacity="0.45" stroke-width="1.3" />
                <circle cx="46" cy="21" r="4.2" fill="#FFFFFF" />
                <circle cx="46" cy="21" r="6.8" stroke="#A7F3D0" stroke-opacity="0.45" stroke-width="1.3" />
                <circle cx="32" cy="15.5" r="4.6" fill="#FFFFFF" />
                <circle cx="32" cy="15.5" r="7.4" stroke="#6EE7B7" stroke-opacity="0.55" stroke-width="1.4" />
              </svg>
            </div>
            @if (!sidebarCollapsed()) {
              <div style="min-width: 0;">
                <span class="ygg-brand-title">Yggdrasil</span>
                <span class="ygg-brand-sub">Decision Engine</span>
              </div>
            }
          </a>

          <button
            type="button"
            class="sb-collapse-btn"
            (click)="sidebarCollapsed.set(!sidebarCollapsed())"
            [title]="sidebarCollapsed() ? 'Expandir barra lateral' : 'Recolher barra lateral'"
          >
            <span class="material-symbols-outlined" style="font-size: 18px;">
              {{ sidebarCollapsed() ? 'chevron_right' : 'chevron_left' }}
            </span>
          </button>
        </div>

        <!-- Mandator Context Selector -->
        @if (!sidebarCollapsed()) {
          <div class="sb-mandator-box">
            <div class="row" style="justify-content: space-between; margin-bottom: 5px;">
              <span class="sb-section-label" style="margin: 0;">MANDATOR ATIVO</span>
              <ygg-info-tip term="mandator" />
            </div>
            <select
              class="select sb-mandator-select"
              aria-label="Mandator ativo"
              [ngModel]="mandatorFacade.selectedMandatorId() ?? ''"
              (ngModelChange)="onMandatorChange($event)"
            >
              @if (mandatorFacade.mandators().length === 0) {
                <option value="">{{ 'header.noMandator' | t }}</option>
              }
              @for (m of mandatorFacade.mandators(); track m.id) {
                <option [value]="m.id">{{ m.name }} ({{ m.id }})</option>
              }
            </select>
          </div>
        }

        <!-- Grouped Navigation -->
        <nav class="sb-nav" aria-label="Navegação principal" (click)="mobileMenuOpen.set(false)">
          <div class="sb-group">
            @if (!sidebarCollapsed()) { <div class="sb-section-label">INÍCIO</div> }
            <a routerLink="/" routerLinkActive="sb-link-active" [routerLinkActiveOptions]="{ exact: true }" class="sb-link" title="Visão Geral">
              <span class="material-symbols-outlined">home</span>
              @if (!sidebarCollapsed()) { <span>Visão Geral</span> }
            </a>
            <a routerLink="/wizard" routerLinkActive="sb-link-active" class="sb-link" title="Wizard Completo">
              <span class="material-symbols-outlined">auto_fix_high</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.wizard' | t }}</span> }
            </a>
          </div>

          <div class="sb-group">
            @if (!sidebarCollapsed()) { <div class="sb-section-label">CONSTRUIR</div> }
            <a routerLink="/models" routerLinkActive="sb-link-active" class="sb-link" title="Modelos">
              <span class="material-symbols-outlined">folder_open</span>
              @if (!sidebarCollapsed()) { <span>Modelos</span> }
            </a>
            <a routerLink="/rule-builder" routerLinkActive="sb-link-active" class="sb-link" title="Criar Regra">
              <span class="material-symbols-outlined">add_circle</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.ruleBuilder' | t }}</span> }
            </a>
            <a routerLink="/lists" routerLinkActive="sb-link-active" class="sb-link" title="Listas O(1)">
              <span class="material-symbols-outlined">list_alt</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.lists' | t }} O(1)</span> }
            </a>
          </div>

          <div class="sb-group">
            @if (!sidebarCollapsed()) { <div class="sb-section-label">TESTAR &amp; VALIDAR</div> }
            <a routerLink="/playground" routerLinkActive="sb-link-active" class="sb-link" title="Simulador">
              <span class="material-symbols-outlined">play_circle</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.treeSimulator' | t }}</span> }
            </a>
            <a routerLink="/simulations" routerLinkActive="sb-link-active" class="sb-link" title="Backtesting">
              <span class="material-symbols-outlined">compare_arrows</span>
              @if (!sidebarCollapsed()) { <span>Backtesting</span> }
            </a>
            <a routerLink="/history" routerLinkActive="sb-link-active" class="sb-link" title="Histórico">
              <span class="material-symbols-outlined">manage_search</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.history' | t }}</span> }
            </a>
          </div>

          <div class="sb-group">
            @if (!sidebarCollapsed()) { <div class="sb-section-label">OPERAR &amp; INTEGRAR</div> }
            <a routerLink="/dashboard" routerLinkActive="sb-link-active" class="sb-link" title="Auditoria & APM">
              <span class="material-symbols-outlined">monitoring</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.audit' | t }}</span> }
            </a>
            <a routerLink="/mandators" routerLinkActive="sb-link-active" class="sb-link" title="Mandators">
              <span class="material-symbols-outlined">shield</span>
              @if (!sidebarCollapsed()) { <span>Mandators</span> }
            </a>
            <a routerLink="/integrations" routerLinkActive="sb-link-active" class="sb-link" title="Integrações">
              <span class="material-symbols-outlined">vpn_key</span>
              @if (!sidebarCollapsed()) { <span>Integrações</span> }
            </a>
            <a routerLink="/accounts" routerLinkActive="sb-link-active" class="sb-link" title="Contas & Usuários">
              <span class="material-symbols-outlined">manage_accounts</span>
              @if (!sidebarCollapsed()) { <span>Contas</span> }
            </a>
            <a routerLink="/docs" routerLinkActive="sb-link-active" class="sb-link" title="Docs & FAQ">
              <span class="material-symbols-outlined">menu_book</span>
              @if (!sidebarCollapsed()) { <span>{{ 'nav.docs' | t }}</span> }
            </a>
          </div>
        </nav>

        <!-- Bottom Storage Telemetry Pill -->
        @if (!sidebarCollapsed() && metadataFacade.storageStatus(); as storage) {
          <div class="sb-footer">
            <span class="storage-pill mono" title="Banco de dados e Cache L2 ativos">
              <span class="live-dot-mini"></span>
              DB: {{ storage.databaseProvider }} · Cache: {{ storage.cacheProvider }}
            </span>
          </div>
        }
      </aside>

      <!-- Right Main Workspace Column -->
      <div class="saas-content-col">
        <!-- Single Slim Top Context Bar -->
        <header class="saas-topbar">
          <div class="row" style="gap: 10px; min-width: 0;">
            <button
              type="button"
              class="mobile-menu-btn"
              (click)="mobileMenuOpen.set(!mobileMenuOpen())"
              aria-label="Abrir menu"
            >
              <span class="material-symbols-outlined">menu</span>
            </button>

            <!-- Dynamic Breadcrumb -->
            <div class="breadcrumb" aria-label="Localização atual">
              <a routerLink="/" class="bc-root">Yggdrasil</a>
              @if (mandatorFacade.selectedMandatorId(); as mId) {
                <span class="bc-sep">/</span>
                <span class="bc-tenant mono">{{ mId }}</span>
              }
              <span class="bc-sep">/</span>
              <span class="bc-page">{{ currentPageTitle() }}</span>
            </div>
          </div>

          <div class="row" style="gap: 8px; flex-shrink: 0;">
            @if (accountFacade.currentAccount(); as activeAccount) {
              <div class="account-pill" title="Conta autenticada via JWT">
                <a routerLink="/accounts" class="account-pill-link">
                  <span class="account-avatar">{{ accountInitials(activeAccount.fullName) }}</span>
                  <span class="hide-sm" style="font-size: 12.5px; font-weight: 600;">{{ activeAccount.username }}</span>
                  @if (activeAccount.roles.length > 0) {
                    <span class="badge badge-champion mono hide-sm" style="font-size: 9.5px; padding: 1px 6px;">
                      {{ primaryRole(activeAccount.roles) }}
                    </span>
                  }
                </a>
                <button
                  type="button"
                  class="account-logout-btn"
                  (click)="accountFacade.logout()"
                  title="Sair da conta"
                >
                  <span class="material-symbols-outlined" style="font-size: 15px;">logout</span>
                </button>
              </div>
            } @else {
              <a routerLink="/login" class="btn btn-sm" title="Entrar ou criar conta">
                <span class="material-symbols-outlined" aria-hidden="true" style="font-size: 16px;">person</span>
                <span class="hide-sm">Entrar</span>
              </a>
            }

            <div class="ygg-control-pill" title="Idioma / Language">
              <span class="material-symbols-outlined muted" style="font-size: 16px;" aria-hidden="true">language</span>
              <select
                class="ygg-inline-select mono"
                aria-label="Language"
                [ngModel]="i18n.locale()"
                (ngModelChange)="onLocaleChange($event)"
              >
                @for (loc of i18n.supportedLocales; track loc.code) {
                  <option [value]="loc.code">{{ loc.shortLabel }}</option>
                }
              </select>
            </div>

            <button
              class="btn btn-sm"
              type="button"
              (click)="themeService.toggle()"
              [title]="(themeService.isDark() ? 'theme.switchToLight' : 'theme.switchToDark') | t"
            >
              <span class="material-symbols-outlined" aria-hidden="true" style="font-size: 16px;">
                {{ themeService.isDark() ? 'light_mode' : 'dark_mode' }}
              </span>
              <span class="hide-sm">{{ (themeService.isDark() ? 'theme.light' : 'theme.dark') | t }}</span>
            </button>

            <button class="btn btn-primary btn-sm" type="button" (click)="goToNewRule()">
              <span class="material-symbols-outlined" aria-hidden="true" style="font-size: 16px;">add</span>
              <span>{{ 'header.newTree' | t }}</span>
            </button>
          </div>
        </header>

        <!-- Page Canvas -->
        <main class="saas-main">
          @if (metadataFacade.error()) {
            <div class="alert-error" style="margin-bottom: 16px;">
              {{ metadataFacade.error() }}
            </div>
          }
          <div class="page-stage">
            <router-outlet />
          </div>
        </main>
      </div>
    </div>
    }

    <ygg-toast-container />
  `,
  styles: [`
    .auth-shell {
      min-height: 100vh;
      background: var(--bg-app);
      display: flex;
      flex-direction: column;
    }
    .saas-shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 248px minmax(0, 1fr);
      background: var(--bg-app);
      transition: grid-template-columns 0.18s ease;
    }
    .saas-shell.sidebar-collapsed {
      grid-template-columns: 68px minmax(0, 1fr);
    }
    .saas-sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: var(--bg-surface);
      border-right: 1px solid var(--border-subtle);
      z-index: 50;
      overflow: hidden;
    }
    .sb-brand-row {
      height: 58px;
      padding: 0 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border-subtle);
      flex-shrink: 0;
    }
    .ygg-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text-primary);
      min-width: 0;
      border-radius: 10px;
      padding: 2px 4px 2px 0;
      outline: none;
    }
    .ygg-brand:focus-visible {
      box-shadow: 0 0 0 2px var(--accent);
    }
    .ygg-logo-box {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 4px 12px rgba(6, 78, 59, 0.28);
      transition: transform 0.16s ease, box-shadow 0.16s ease;
    }
    .ygg-brand:hover .ygg-logo-box {
      transform: translateY(-1px) scale(1.03);
      box-shadow: 0 6px 16px rgba(16, 185, 129, 0.34);
    }
    .ygg-brand-title {
      display: block;
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 16px;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }
    .ygg-brand-sub {
      display: block;
      font-size: 10.5px;
      color: var(--text-secondary);
      margin-top: 1px;
    }
    .sb-collapse-btn {
      width: 26px;
      height: 26px;
      border-radius: 7px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .sb-collapse-btn:hover {
      color: var(--text-primary);
      border-color: var(--border-strong);
    }
    .sb-mandator-box {
      padding: 12px 12px 10px;
      border-bottom: 1px solid var(--border-subtle);
    }
    .sb-mandator-select {
      font-size: 12.5px;
      padding: 6px 8px;
    }
    .sb-nav {
      flex: 1;
      overflow-y: auto;
      padding: 10px 8px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .sb-group {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .sb-section-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--text-secondary);
      padding: 0 10px 4px;
      opacity: 0.85;
    }
    .sb-link {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 9px;
      text-decoration: none;
      color: var(--text-secondary);
      font-size: 13px;
      font-weight: 500;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .sb-link .material-symbols-outlined {
      font-size: 18px;
      flex-shrink: 0;
    }
    .sb-link:hover {
      background: var(--bg-surface-low);
      color: var(--text-primary);
    }
    .sb-link-active {
      background: var(--accent-soft);
      color: var(--accent);
      font-weight: 600;
    }
    .sb-link-active:hover {
      background: var(--accent-soft);
      color: var(--accent);
    }
    .sidebar-collapsed .sb-link {
      justify-content: center;
      padding: 9px;
    }
    .sb-footer {
      padding: 10px 12px;
      border-top: 1px solid var(--border-subtle);
    }
    .storage-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: var(--text-secondary);
    }
    .live-dot-mini {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--success);
      flex-shrink: 0;
    }

    /* Right Workspace Column */
    .saas-content-col {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .saas-topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      height: 58px;
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--header-glass);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border-subtle);
    }
    .breadcrumb {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
    }
    .bc-root {
      color: var(--text-secondary);
      text-decoration: none;
      font-weight: 500;
    }
    .bc-root:hover {
      color: var(--text-primary);
    }
    .bc-sep {
      color: var(--border-strong);
    }
    .bc-tenant {
      font-size: 12px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
    }
    .bc-page {
      font-family: var(--font-display);
      font-weight: 700;
      color: var(--text-primary);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ygg-control-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 9999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      height: 32px;
    }
    .account-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 6px 3px 4px;
      border-radius: 9999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      height: 32px;
    }
    .account-pill-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      color: var(--text-primary);
      padding-right: 4px;
    }
    .account-avatar {
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      background: var(--accent);
      color: var(--on-accent);
      font-family: var(--font-display);
      font-size: 10.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .account-logout-btn {
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .account-logout-btn:hover {
      background: var(--bg-surface-low);
      color: var(--danger);
    }
    .ygg-inline-select {
      border: none;
      background: transparent;
      color: var(--text-primary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      outline: none;
    }
    .saas-main {
      flex: 1;
      width: 100%;
      max-width: 1400px;
      margin: 0 auto;
      padding: 24px 28px 40px;
    }
    .page-stage {
      animation: yggPageFade 0.18s ease-out;
    }
    @keyframes yggPageFade {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .mobile-menu-btn {
      display: none;
      width: 34px;
      height: 34px;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .mobile-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(9, 14, 12, 0.45);
      z-index: 48;
    }
    @media (max-width: 960px) {
      .saas-shell,
      .saas-shell.sidebar-collapsed {
        grid-template-columns: 1fr;
      }
      .saas-sidebar {
        position: fixed;
        left: -260px;
        width: 248px;
        transition: left 0.18s ease;
      }
      .saas-sidebar.mobile-open {
        left: 0;
      }
      .sb-collapse-btn {
        display: none;
      }
      .mobile-menu-btn {
        display: inline-flex;
      }
      .saas-topbar {
        padding: 0 14px;
      }
      .saas-main {
        padding: 16px;
      }
      .hide-sm {
        display: none;
      }
    }
  `],
})
export class AppComponent implements OnInit {
  private readonly router = inject(Router);
  readonly metadataFacade = inject(MetadataFacade);
  readonly mandatorFacade = inject(MandatorFacade);
  readonly securityFacade = inject(SecurityFacade);
  readonly accountFacade = inject(AccountFacade);
  readonly themeService = inject(ThemeService);
  readonly i18n = inject(I18nService);

  readonly sidebarCollapsed = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly currentUrl = signal(this.router.url);

  readonly currentPageTitle = computed(() => {
    const url = this.currentUrl().split('?')[0];
    if (url === '/' || url === '/home') return 'Visão Geral';
    if (url.startsWith('/wizard')) return 'Wizard Completo';
    if (url.startsWith('/models/')) return 'Estúdio do Modelo';
    if (url.startsWith('/models') || url.startsWith('/revisions')) return 'Modelos';
    if (url.startsWith('/rule-builder')) return 'Criador de Regras';
    if (url.startsWith('/lists')) return 'Listas de Referência';
    if (url.startsWith('/playground')) return 'Simulador';
    if (url.startsWith('/simulations')) return 'Backtesting';
    if (url.startsWith('/history')) return 'Histórico de Eventos';
    if (url.startsWith('/dashboard')) return 'Auditoria & APM';
    if (url.startsWith('/mandators')) return 'Mandators';
    if (url.startsWith('/integrations')) return 'Integrações';
    if (url.startsWith('/accounts')) return 'Contas & Usuários';
    if (url.startsWith('/login') || url.startsWith('/auth')) return 'Login';
    if (url.startsWith('/docs')) return 'Docs & FAQ';
    return 'Yggdrasil';
  });

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));
  }

  async ngOnInit(): Promise<void> {
    if (!this.accountFacade.isAuthenticated()) {
      return;
    }
    const valid = await this.accountFacade.restoreSession();
    if (!valid) {
      void this.router.navigate(['/']);
      return;
    }
    await Promise.all([
      this.metadataFacade.bootstrap(),
      this.mandatorFacade.loadAll(),
    ]);
  }

  onLocaleChange(locale: SupportedLocale): void {
    this.i18n.setLocale(locale);
  }

  onMandatorChange(mandatorId: string): void {
    if (mandatorId) {
      this.mandatorFacade.select(mandatorId);
    }
  }

  goToNewRule(): void {
    void this.router.navigate(['/rule-builder']);
  }

  accountInitials(name: string): string {
    return (
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || 'US'
    );
  }

  primaryRole(roles: string[]): string {
    if (roles.includes('ADMIN')) return 'ADMIN';
    if (roles.includes('APPROVER')) return 'APPROVER';
    if (roles.includes('AUTHOR')) return 'AUTHOR';
    return roles[0] ?? 'VIEWER';
  }
}
