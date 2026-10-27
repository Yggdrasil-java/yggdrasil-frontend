import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SecurityFacade } from '../application/security.facade';

const BEARER_STORAGE_KEY = 'yggdrasil.jwt';
const ACCOUNT_STORAGE_KEY = 'yggdrasil.currentAccount';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) {
    return next(req);
  }

  const router = inject(Router);
  const securityFacade = inject(SecurityFacade);
  const token = getStoredBearerToken();
  const isPublicAuthCall =
    req.url.startsWith('/api/v1/auth/login') ||
    req.url.startsWith('/api/v1/auth/register') ||
    req.url.startsWith('/api/v1/auth/status');

  const request =
    token && !isPublicAuthCall
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(request).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isPublicAuthCall) {
        clearStoredSession();
        securityFacade.clearSession();
        const currentUrl = router.url;
        if (currentUrl && currentUrl !== '/' && !currentUrl.startsWith('/?')) {
          void router.navigate(['/'], {
            queryParams: { returnUrl: currentUrl },
          });
        }
      }
      return throwError(() => err);
    })
  );
};

export function getStoredBearerToken(): string {
  return (localStorage.getItem(BEARER_STORAGE_KEY) ?? '').trim();
}

export function setStoredBearerToken(token: string): void {
  const trimmed = token.trim();
  if (trimmed) {
    localStorage.setItem(BEARER_STORAGE_KEY, trimmed);
  } else {
    localStorage.removeItem(BEARER_STORAGE_KEY);
  }
}

export function clearStoredSession(): void {
  localStorage.removeItem(BEARER_STORAGE_KEY);
  localStorage.removeItem(ACCOUNT_STORAGE_KEY);
}
