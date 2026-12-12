import { Routes } from '@angular/router';
import { authGuard } from './infrastructure/auth.guard';

export const appRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./ui/pages/home.page').then((m) => m.HomePage),
  },
  { path: 'home', redirectTo: '', pathMatch: 'full' },
  { path: 'login', redirectTo: '', pathMatch: 'full' },
  { path: 'auth', redirectTo: '', pathMatch: 'full' },
  {
    path: 'wizard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/setup-wizard.page').then((m) => m.SetupWizardPage),
  },
  {
    path: 'models',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/models-catalog.page').then((m) => m.ModelsCatalogPage),
  },
  {
    path: 'models/:revisionId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/revisions.page').then((m) => m.RevisionsPage),
  },
  { path: 'revisions', redirectTo: 'models', pathMatch: 'full' },
  {
    path: 'rule-builder',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/rule-builder.page').then((m) => m.RuleBuilderPage),
  },
  {
    path: 'lists',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/reference-lists.page').then((m) => m.ReferenceListsPage),
  },
  {
    path: 'playground',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/playground.page').then((m) => m.PlaygroundPage),
  },
  {
    path: 'simulations',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/simulation.page').then((m) => m.SimulationPage),
  },
  {
    path: 'history',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/event-search.page').then((m) => m.EventSearchPage),
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: 'mandators',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/mandator-list.page').then((m) => m.MandatorListPage),
  },
  {
    path: 'integrations',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/integrations.page').then((m) => m.IntegrationsPage),
  },
  {
    path: 'accounts',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/accounts.page').then((m) => m.AccountsPage),
  },
  {
    path: 'accounts',
    loadComponent: () =>
      import('./ui/pages/accounts.page').then((m) => m.AccountsPage),
  },
  {
    path: 'docs',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./ui/pages/docs.page').then((m) => m.DocsPage),
  },
  { path: '**', redirectTo: '' },
];
