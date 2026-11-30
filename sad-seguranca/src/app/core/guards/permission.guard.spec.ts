import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { permissionGuard } from './permission.guard';
import { PermissionService } from '../services/permission.service';
import { routes } from '../../app.routes';

describe('permissionGuard', () => {
  let router: Router;
  let permissionServiceSpy: jasmine.SpyObj<PermissionService>;

  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = { url: '/simulation' } as RouterStateSnapshot;

  beforeEach(() => {
    permissionServiceSpy = jasmine.createSpyObj<PermissionService>('PermissionService', ['hasPermission']);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PermissionService, useValue: permissionServiceSpy }
      ]
    });

    router = TestBed.inject(Router);
  });

  it('deve liberar acesso quando o usuário possuir a permissão exigida', () => {
    permissionServiceSpy.hasPermission.and.returnValue(true);

    const guardFn = permissionGuard('SIMULATIONS_EXECUTE');
    const result = TestBed.runInInjectionContext(() => guardFn(dummyRoute, dummyState));

    expect(permissionServiceSpy.hasPermission).toHaveBeenCalledWith('SIMULATIONS_EXECUTE');
    expect(result).toBeTrue();
  });

  it('deve redirecionar para /dashboard?accessDenied=true quando não possuir permissão', () => {
    permissionServiceSpy.hasPermission.and.returnValue(false);

    const guardFn = permissionGuard('SIMULATIONS_EXECUTE');
    const result = TestBed.runInInjectionContext(() => guardFn(dummyRoute, dummyState));

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard?accessDenied=true');
  });

  it('deve configurar os guards RBAC nas rotas protegidas da aplicação', () => {
    const dashboardRoute = routes.find(r => r.path === 'dashboard');
    const simulationRoute = routes.find(r => r.path === 'simulation');
    const reportsRoute = routes.find(r => r.path === 'reports');
    const usersRoute = routes.find(r => r.path === 'users');

    expect(dashboardRoute?.canActivate?.length).toBe(2);
    expect(simulationRoute?.canActivate?.length).toBe(2);
    expect(reportsRoute?.canActivate?.length).toBe(2);
    expect(usersRoute?.canActivate?.length).toBe(2);
  });

  it('deve negar acesso a USERS_MANAGE redirecionando para /dashboard?accessDenied=true', () => {
    permissionServiceSpy.hasPermission.and.returnValue(false);

    const guardFn = permissionGuard('USERS_MANAGE');
    const result = TestBed.runInInjectionContext(() =>
      guardFn(dummyRoute, { url: '/users' } as RouterStateSnapshot)
    );

    expect(permissionServiceSpy.hasPermission).toHaveBeenCalledWith('USERS_MANAGE');
    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard?accessDenied=true');
  });
});
