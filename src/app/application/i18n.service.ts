import { Injectable, signal } from '@angular/core';
import { SUPPORTED_LOCALES, SupportedLocale } from '../domain/i18n.models';
import { TRANSLATIONS } from '../domain/translations.data';

const STORAGE_KEY = 'yggdrasil.locale';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly supportedLocales = SUPPORTED_LOCALES;
  readonly locale = signal<SupportedLocale>(this.detectInitialLocale());

  constructor() {
    this.syncDocumentLang(this.locale());
  }

  setLocale(next: SupportedLocale): void {
    this.locale.set(next);
    this.syncDocumentLang(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage restrictions
    }
  }

  translate(key: string, params?: Record<string, string | number>): string {
    const currentDict = TRANSLATIONS[this.locale()] ?? TRANSLATIONS['pt-BR'];
    let text = currentDict[key] ?? TRANSLATIONS['pt-BR'][key] ?? key;
    if (params) {
      for (const [paramKey, paramValue] of Object.entries(params)) {
        text = text.replaceAll(`{${paramKey}}`, String(paramValue));
      }
    }
    return text;
  }

  private detectInitialLocale(): SupportedLocale {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SupportedLocale | null;
      if (saved && saved in TRANSLATIONS) {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'pt-BR';
  }

  private syncDocumentLang(code: SupportedLocale): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
    }
  }
}
