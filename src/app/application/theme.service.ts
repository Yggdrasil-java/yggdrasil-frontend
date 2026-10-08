import { Injectable, computed, signal } from '@angular/core';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'yggdrasil.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  readonly preference = signal<ThemePreference>(this.readSavedPreference());
  readonly resolvedTheme = signal<ResolvedTheme>('light');
  readonly isDark = computed(() => this.resolvedTheme() === 'dark');

  constructor() {
    this.syncResolvedTheme();
    this.mediaQuery?.addEventListener('change', () => {
      if (this.preference() === 'system') {
        this.syncResolvedTheme();
      }
    });
  }

  setPreference(next: ThemePreference): void {
    this.preference.set(next);
    try {
      if (next === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage restrictions
    }
    this.syncResolvedTheme();
  }

  toggle(): void {
    this.setPreference(this.isDark() ? 'light' : 'dark');
  }

  private syncResolvedTheme(): void {
    const pref = this.preference();
    const resolved: ResolvedTheme =
      pref === 'system' ? (this.mediaQuery?.matches ? 'dark' : 'light') : pref;
    this.resolvedTheme.set(resolved);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.style.colorScheme = resolved;
    }
  }

  private readSavedPreference(): ThemePreference {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      if (value === 'dark' || value === 'light') {
        return value;
      }
      return 'system';
    } catch {
      return 'system';
    }
  }
}
