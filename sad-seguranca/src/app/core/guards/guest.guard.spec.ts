import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, of, firstValueFrom } from 'rxjs';
import { guestGuard } from './guest.guard';
import { AuthService } from '../services/auth.service';
import { AuthSession } from '../models/user-session.model';
import { routes } from '../../app.routes';

describe('guestGuard', () => {
  let router: Router;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  const dummyRoute = {} as ActivatedRouteSnapshot;
  const loginState = { url: '/login' } as RouterStateSnapshot;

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

  function runGuard() {
    return TestBed.runInInjectionContext(() => guestGuard(dummyRoute, loginState));
  }

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', [
      'isAuthenticated',
      'hasPendingSessionValidation',
      'restoreSession'
    ]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy }
      ]
    });

    router = TestBed.inject(Router);
  });

  it('deve redirecionar para /dashboard quando o usuário já está autenticado', () => {
    authServiceSpy.isAuthenticated.and.returnValue(true);

    const result = runGuard();

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });

  it('deve liberar acesso ao /login quando não há sessão nem validação pendente', () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    authServiceSpy.hasPendingSessionValidation.and.returnValue(false);

    const result = runGuard();

    expect(result).toBeTrue();
    expect(authServiceSpy.restoreSession).not.toHaveBeenCalled();
  });

  it('deve aguardar restoreSession() e redirecionar para /dashboard se a sessão salva for válida', async () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    authServiceSpy.hasPendingSessionValidation.and.returnValue(true);
    authServiceSpy.restoreSession.and.returnValue(of(sampleSession));

    const result$ = runGuard() as Observable<boolean | UrlTree>;
    const resolved = await firstValueFrom(result$);

    expect(resolved instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(resolved as UrlTree)).toBe('/dashboard');
  });

  it('deve aguardar restoreSession() e liberar /login se a sessão salva for inválida', async () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    authServiceSpy.hasPendingSessionValidation.and.returnValue(true);
    authServiceSpy.restoreSession.and.returnValue(of(null));

    const result$ = runGuard() as Observable<boolean | UrlTree>;
    const resolved = await firstValueFrom(result$);

    expect(resolved).toBeTrue();
  });

  it('deve proteger a rota /register com guestGuard redirecionando usuário autenticado para /dashboard', () => {
    const registerRoute = routes.find(r => r.path === 'register');
    expect(registerRoute).toBeDefined();
    expect(registerRoute?.canActivate).toContain(guestGuard);

    authServiceSpy.isAuthenticated.and.returnValue(true);
    const registerState = { url: '/register' } as RouterStateSnapshot;
    const result = TestBed.runInInjectionContext(() => guestGuard(dummyRoute, registerState));

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });
});
