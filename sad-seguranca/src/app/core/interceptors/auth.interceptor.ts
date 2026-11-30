import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

function stripQueryAndTrailingSlash(url: string): string {
  const withoutQuery = url.split('?')[0].split('#')[0];
  return withoutQuery.endsWith('/') ? withoutQuery.slice(0, -1) : withoutQuery;
}

function isApiRequest(url: string): boolean {
  const baseUrl = stripQueryAndTrailingSlash(environment.apiUrl);
  return url === baseUrl || url.startsWith(`${baseUrl}/`) || url.startsWith(`${baseUrl}?`);
}

function isLoginRequest(req: HttpRequest<unknown>): boolean {
  const loginUrl = `${stripQueryAndTrailingSlash(environment.apiUrl)}/auth/login`;
  return req.method.toUpperCase() === 'POST' && stripQueryAndTrailingSlash(req.url) === loginUrl;
}

function isRegisterRequest(req: HttpRequest<unknown>): boolean {
  const registerUrl = `${stripQueryAndTrailingSlash(environment.apiUrl)}/auth/register`;
  return req.method.toUpperCase() === 'POST' && stripQueryAndTrailingSlash(req.url) === registerUrl;
}

function isAuthMeRequest(req: HttpRequest<unknown>): boolean {
  const meUrl = `${stripQueryAndTrailingSlash(environment.apiUrl)}/auth/me`;
  return req.method.toUpperCase() === 'GET' && stripQueryAndTrailingSlash(req.url) === meUrl;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url) || isLoginRequest(req) || isRegisterRequest(req)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const wasAuthenticated = authService.isAuthenticated();
  const isMe = isAuthMeRequest(req);

  const token = isMe
    ? (authService.getToken() ?? authService.getStoredToken())
    : authService.getToken();

  const authReq = token && !req.headers.has('Authorization')
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (isMe && !wasAuthenticated) {
          authService.clearSession();
        } else {
          authService.handleSessionExpired();
        }
      }

      return throwError(() => error);
    })
  );
};
