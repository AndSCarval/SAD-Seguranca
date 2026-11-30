import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, of, firstValueFrom } from 'rxjs';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { AuthSession } from '../models/user-session.model';

describe('authGuard', () => {
  let router: Router;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  const dummyRoute = {} as ActivatedRouteSnapshot;

  const sampleSession: AuthSession = {
    token: 'valid-token',
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
    authenticatedAt: new Date().toISOString(),
    user: {
      id: '1',
      name: 'Carlos Mendes',
      email: 'ciso@empresa.local',
      role: 'CISO',
      active: true,
      roleTitle: 'Chief Information Security Officer (CISO)',
      avatarInitials: 'CM'
    }
  };

  function runGuard(url: string) {
    const state = { url } as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => authGuard(dummyRoute, state));
  }

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', [
      'isAuthenticated',
      'hasPendingSessionValidation',
      'restoreSession',
      'clearSession'
    ]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy }
      ]
    });

    router = TestBed.inject(Router);
  });

  it('deve liberar acesso imediatamente quando o usuário já está autenticado', () => {
    authServiceSpy.isAuthenticated.and.returnValue(true);

    const result = runGuard('/dashboard');

    expect(result).toBeTrue();
    expect(authServiceSpy.restoreSession).not.toHaveBeenCalled();
  });

  it('deve redirecionar para /login preservando returnUrl quando não há sessão pendente', () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    authServiceSpy.hasPendingSessionValidation.and.returnValue(false);

    const result = runGuard('/reports');

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Freports');
    expect(authServiceSpy.clearSession).toHaveBeenCalled();
  });

  it('deve aguardar restoreSession() quando houver sessão pendente e liberar rota se válida', async () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    authServiceSpy.hasPendingSessionValidation.and.returnValue(true);
    authServiceSpy.restoreSession.and.returnValue(of(sampleSession));

    const result$ = runGuard('/simulation') as Observable<boolean | UrlTree>;
    const resolved = await firstValueFrom(result$);

    expect(authServiceSpy.restoreSession).toHaveBeenCalledTimes(1);
    expect(resolved).toBeTrue();
  });

  it('deve aguardar restoreSession() e retornar UrlTree para /login se o token for rejeitado', async () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    authServiceSpy.hasPendingSessionValidation.and.returnValue(true);
    authServiceSpy.restoreSession.and.returnValue(of(null));

    const result$ = runGuard('/dashboard') as Observable<boolean | UrlTree>;
    const resolved = await firstValueFrom(result$);

    expect(authServiceSpy.restoreSession).toHaveBeenCalledTimes(1);
    expect(resolved instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(resolved as UrlTree)).toBe('/login?returnUrl=%2Fdashboard');
  });
});
