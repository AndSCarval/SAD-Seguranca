import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { SidebarComponent } from './sidebar.component';
import { ApplicationDataService } from '../../../core/services/application-data.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuthSession, UserRole, toUserProfile } from '../../../core/models/user-session.model';

describe('SidebarComponent (RBAC)', () => {
  let fixture: ComponentFixture<SidebarComponent>;
  let session$: BehaviorSubject<AuthSession | null>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let appDataServiceSpy: jasmine.SpyObj<ApplicationDataService>;

  const makeSession = (role: UserRole): AuthSession => ({
    token: 'jwt',
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
    authenticatedAt: new Date().toISOString(),
    user: toUserProfile({
      id: '1',
      name: `User ${role}`,
      email: `${role.toLowerCase()}@empresa.local`,
      role,
      active: true
    })
  });

  beforeEach(async () => {
    session$ = new BehaviorSubject<AuthSession | null>(null);
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser'], {
      session$: session$.asObservable()
    });
    authServiceSpy.getCurrentUser.and.callFake(() => session$.getValue()?.user ?? null);

    appDataServiceSpy = jasmine.createSpyObj<ApplicationDataService>('ApplicationDataService', [], {
      summary$: new BehaviorSubject(null).asObservable()
    });

    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ApplicationDataService, useValue: appDataServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();
  });

  const getNavLabels = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.nav-label') as NodeListOf<HTMLElement>)
      .map(el => el.textContent?.trim() ?? '');

  it('deve exibir Dashboard, Simulação, Relatórios e Gerenciar Usuários para CISO', () => {
    session$.next(makeSession('CISO'));
    fixture.detectChanges();
    expect(getNavLabels()).toEqual([
      'Dashboard Principal',
      'Módulo de Simulação',
      'Relatórios e Decisão',
      'Gerenciar Usuários'
    ]);
  });

  it('deve exibir Dashboard, Simulação e Relatórios (sem Gerenciar Usuários) para RISK_ANALYST', () => {
    session$.next(makeSession('RISK_ANALYST'));
    fixture.detectChanges();
    expect(getNavLabels()).toEqual([
      'Dashboard Principal',
      'Módulo de Simulação',
      'Relatórios e Decisão'
    ]);
  });

  it('deve ocultar Módulo de Simulação para AUDITOR e SECURITY_OPERATOR', () => {
    for (const role of ['AUDITOR', 'SECURITY_OPERATOR'] as UserRole[]) {
      session$.next(makeSession(role));
      fixture.detectChanges();
      expect(getNavLabels()).toEqual([
        'Dashboard Principal',
        'Relatórios e Decisão'
      ]);
    }
  });
});
