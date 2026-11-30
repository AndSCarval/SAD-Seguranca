import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { Permission, PermissionService } from './permission.service';
import { AuthService } from './auth.service';
import { AuthSession, UserRole, toUserProfile } from '../models/user-session.model';

describe('PermissionService', () => {
  let service: PermissionService;
  let session$: BehaviorSubject<AuthSession | null>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  const makeSession = (role: UserRole): AuthSession => ({
    token: 'jwt-token',
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
    authenticatedAt: new Date().toISOString(),
    user: toUserProfile({
      id: 'user-1',
      name: `Usuário ${role}`,
      email: `${role.toLowerCase()}@empresa.local`,
      role,
      active: true
    })
  });

  beforeEach(() => {
    session$ = new BehaviorSubject<AuthSession | null>(null);
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser'], {
      session$: session$.asObservable()
    });
    authServiceSpy.getCurrentUser.and.callFake(() => session$.getValue()?.user ?? null);

    TestBed.configureTestingModule({
      providers: [
        PermissionService,
        { provide: AuthService, useValue: authServiceSpy }
      ]
    });

    service = TestBed.inject(PermissionService);
  });

  it('deve negar todas as permissões quando não houver usuário autenticado', async () => {
    expect(service.getCurrentRole()).toBeNull();
    expect(service.hasPermission('DASHBOARD_VIEW')).toBeFalse();
    expect(service.canManageUsers()).toBeFalse();
    expect(await firstValueFrom(service.can$('DASHBOARD_VIEW'))).toBeFalse();
  });

  it('deve conceder acesso completo ao perfil CISO, incluindo inativação e gerenciamento de usuários', () => {
    session$.next(makeSession('CISO'));

    expect(service.hasRole('CISO')).toBeTrue();
    expect(service.canCreateApplication()).toBeTrue();
    expect(service.canEditApplication()).toBeTrue();
    expect(service.canInactivateApplication()).toBeTrue();
    expect(service.canEvaluateRisk()).toBeTrue();
    expect(service.canRunSimulation()).toBeTrue();
    expect(service.canViewReports()).toBeTrue();
    expect(service.canViewFullReports()).toBeTrue();
    expect(service.canViewAssessmentHistory()).toBeTrue();
    expect(service.canManageUsers()).toBeTrue();
  });

  it('deve conceder análise e edição ao RISK_ANALYST, bloqueando inativação e gerenciamento de usuários', () => {
    session$.next(makeSession('RISK_ANALYST'));

    expect(service.canCreateApplication()).toBeTrue();
    expect(service.canEditApplication()).toBeTrue();
    expect(service.canEvaluateRisk()).toBeTrue();
    expect(service.canRunSimulation()).toBeTrue();
    expect(service.canViewReports()).toBeTrue();
    expect(service.canViewFullReports()).toBeTrue();
    expect(service.canViewAssessmentHistory()).toBeTrue();

    expect(service.canInactivateApplication()).toBeFalse();
    expect(service.canManageUsers()).toBeFalse();
  });

  it('deve restringir o AUDITOR apenas a consultas (dashboard, relatórios, histórico e metodologia)', () => {
    session$.next(makeSession('AUDITOR'));

    const allowed: Permission[] = [
      'DASHBOARD_VIEW',
      'APPLICATIONS_VIEW',
      'REPORTS_VIEW',
      'REPORTS_FULL_VIEW',
      'ASSESSMENT_HISTORY_VIEW',
      'METHODOLOGY_VIEW'
    ];
    const denied: Permission[] = [
      'APPLICATIONS_CREATE',
      'APPLICATIONS_EDIT',
      'APPLICATIONS_INACTIVATE',
      'ASSESSMENTS_EXECUTE',
      'SIMULATIONS_EXECUTE',
      'USERS_MANAGE'
    ];

    allowed.forEach(p => expect(service.hasPermission(p)).toBeTrue());
    denied.forEach(p => expect(service.hasPermission(p)).toBeFalse());
  });

  it('deve restringir o SECURITY_OPERATOR a cadastro/edição, consulta e relatórios limitados, sem inativação, avaliação ou simulação', async () => {
    session$.next(makeSession('SECURITY_OPERATOR'));

    expect(service.hasPermission('DASHBOARD_VIEW')).toBeTrue();
    expect(service.hasPermission('APPLICATIONS_VIEW')).toBeTrue();
    expect(service.canCreateApplication()).toBeTrue();
    expect(service.canEditApplication()).toBeTrue();
    expect(service.canViewReports()).toBeTrue();
    expect(service.hasPermission('METHODOLOGY_VIEW')).toBeTrue();

    expect(service.canInactivateApplication()).toBeFalse();
    expect(service.canEvaluateRisk()).toBeFalse();
    expect(service.canRunSimulation()).toBeFalse();
    expect(service.canViewFullReports()).toBeFalse();
    expect(service.canViewAssessmentHistory()).toBeFalse();
    expect(service.canManageUsers()).toBeFalse();

    expect(await firstValueFrom(service.can$('SIMULATIONS_EXECUTE'))).toBeFalse();
    expect(await firstValueFrom(service.can$('REPORTS_VIEW'))).toBeTrue();
  });
});
