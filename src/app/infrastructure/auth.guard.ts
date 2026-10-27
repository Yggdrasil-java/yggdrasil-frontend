import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { getStoredBearerToken } from './auth.interceptor';

export const authGuard: CanActivateFn = (_route, state) => {
  if (getStoredBearerToken()) {
    return true;
  }
  const router = inject(Router);
  return router.createUrlTree(['/'], {
    queryParams: state.url && state.url !== '/' ? { returnUrl: state.url } : {},
  });
};
