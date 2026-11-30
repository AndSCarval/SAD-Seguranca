import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const createLoginUrlTree = (): UrlTree => {
    const returnUrl = state?.url;
    if (returnUrl && returnUrl !== '/' && !returnUrl.startsWith('/login')) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl } });
    }
    return router.createUrlTree(['/login']);
  };

  if (authService.isAuthenticated()) {
    return true;
  }

  if (!authService.hasPendingSessionValidation()) {
    authService.clearSession();
    return createLoginUrlTree();
  }

  return authService.restoreSession().pipe(
    map(session => (session ? true : createLoginUrlTree()))
  );
};
