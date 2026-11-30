import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { AuthService } from '../../core/services/auth.service';
import { ApplicationRisk } from '../../core/models/application-risk.model';
import { AuthSession, UserRole, toUserProfile } from '../../core/models/user-session.model';

describe('DashboardComponent (RBAC)', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;
  let session$: BehaviorSubject<AuthSession | null>;
  let queryParamMap$: BehaviorSubject<ParamMap>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let appDataServiceSpy: jasmine.SpyObj<ApplicationDataService>;

  const sampleApp: ApplicationRisk = {
    id: 'app-1',
    code: 'APP-001',
    name: 'Portal Corporativo',
    category: 'Gestão Corporativa',
    description: '',
    criticalVulnerabilities: 2,
    totalVulnerabilities: 5,
    businessCriticality: 'ALTA',
    internetExposed: true,
    incidentHistory: 1,
    userCount: 500,
    daysSinceLastAudit: 60,
    dataSensitivity: 'CONFIDENCIAL',
    rpiScore: 72,
    initialPriority: 'P2',
    priorityLevel: 'P2',
    priorityLabel: 'Alta',
    technicalDebtAlert: false,
    clusterId: 0,
    clusterName: 'Perfil Perimetral Crítico',
    clusterColor: '#ef4444',
    triggeredRules: [],
    criteriaBreakdown: [],
    keyFactors: [],
    recommendedActions: []
  };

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
    session$ = new BehaviorSubject<AuthSession | null>(makeSession('CISO'));
    queryParamMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({}));

    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser'], {
      session$: session$.asObservable()
    });
    authServiceSpy.getCurrentUser.and.callFake(() => session$.getValue()?.user ?? null);

    appDataServiceSpy = jasmine.createSpyObj<ApplicationDataService>(
      'ApplicationDataService',
      ['createApplication', 'saveApplication', 'evaluateOfficialApplication', 'inactivateApplication', 'reloadPortfolio'],
      {
        applications$: new BehaviorSubject<ApplicationRisk[]>([sampleApp]).asObservable(),
        summary$: new BehaviorSubject(null).asObservable(),
        clusterProfiles$: new BehaviorSubject([]).asObservable()
      }
    );

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ApplicationDataService, useValue: appDataServiceSpy },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const buttonTexts = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .map(btn => btn.textContent?.trim() ?? '');

  it('deve exibir todas as ações para CISO, incluindo Inativar', () => {
    session$.next(makeSession('CISO'));
    fixture.detectChanges();

    const texts = buttonTexts();
    expect(texts).toContain('Simulação What-If');
    expect(texts).toContain('Relatórios e Decisão');
    expect(texts).toContain('+ Nova Aplicação');
    expect(texts).toContain('Reavaliar');
    expect(texts).toContain('Editar');
    expect(texts).toContain('Inativar');
    expect(texts).toContain('Simular');
    expect(texts).toContain('Detalhes');
  });

  it('deve ocultar apenas Inativar para RISK_ANALYST', () => {
    session$.next(makeSession('RISK_ANALYST'));
    fixture.detectChanges();

    const texts = buttonTexts();
    expect(texts).toContain('+ Nova Aplicação');
    expect(texts).toContain('Reavaliar');
    expect(texts).toContain('Editar');
    expect(texts).toContain('Simular');
    expect(texts).toContain('Detalhes');
    expect(texts).not.toContain('Inativar');
  });

  it('deve permitir apenas consulta e Detalhes para AUDITOR (sem criar, editar, inativar, avaliar ou simular)', () => {
    session$.next(makeSession('AUDITOR'));
    fixture.detectChanges();

    const texts = buttonTexts();
    expect(texts).toContain('Relatórios e Decisão');
    expect(texts).toContain('Detalhes');

    expect(texts).not.toContain('Simulação What-If');
    expect(texts).not.toContain('+ Nova Aplicação');
    expect(texts).not.toContain('Avaliar');
    expect(texts).not.toContain('Reavaliar');
    expect(texts).not.toContain('Editar');
    expect(texts).not.toContain('Inativar');
    expect(texts).not.toContain('Simular');

    component.openCreateModal();
    expect(component.isFormModalOpen).toBeFalse();
  });

  it('deve permitir cadastro e edição para SECURITY_OPERATOR sem exibir Inativar, Avaliar/Salvar e Avaliar Risco ou Simular', () => {
    session$.next(makeSession('SECURITY_OPERATOR'));
    fixture.detectChanges();

    const texts = buttonTexts();
    expect(texts).toContain('+ Nova Aplicação');
    expect(texts).toContain('Editar');
    expect(texts).toContain('Relatórios e Decisão');
    expect(texts).toContain('Detalhes');

    expect(texts).not.toContain('Inativar');
    expect(texts).not.toContain('Avaliar');
    expect(texts).not.toContain('Reavaliar');
    expect(texts).not.toContain('Simular');
    expect(texts).not.toContain('Simulação What-If');

    component.openCreateModal();
    fixture.detectChanges();
    const modalButtons = buttonTexts();
    expect(modalButtons).toContain('Salvar Aplicação');
    expect(modalButtons).not.toContain('Salvar e Avaliar Risco');
  });

  it('deve exibir aviso de acesso negado quando query param accessDenied=true estiver presente', () => {
    queryParamMap$.next(convertToParamMap({ accessDenied: 'true' }));
    fixture.detectChanges();

    const banner: HTMLElement | null = fixture.nativeElement.querySelector('.feedback-banner');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('não possui permissão');
  });

  it('deve aplicar transição de fechamento no modal e cancelar caso seja reaberto', fakeAsync(() => {
    component.openCreateModal();
    fixture.detectChanges();
    expect(component.isFormModalOpen).toBeTrue();
    expect(component.isModalClosing).toBeFalse();

    const backdrop = fixture.nativeElement.querySelector('.sad-modal-backdrop') as HTMLElement | null;
    expect(backdrop).not.toBeNull();

    component.closeFormModal();
    fixture.detectChanges();

    if (component.isModalClosing) {
      expect(fixture.nativeElement.querySelector('.sad-modal-backdrop.closing')).not.toBeNull();
      tick(150);
      fixture.detectChanges();
    }
    expect(component.isFormModalOpen).toBeFalse();
    expect(component.isModalClosing).toBeFalse();

    // Reabertura cancela timer de fechamento anterior
    component.openCreateModal();
    component.closeFormModal();
    component.openCreateModal();
    tick(200);
    expect(component.isFormModalOpen).toBeTrue();
    expect(component.isModalClosing).toBeFalse();
  }));
});
