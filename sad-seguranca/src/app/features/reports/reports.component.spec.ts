import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { ReportsComponent } from './reports.component';
import { ApplicationDataService } from '../../core/services/application-data.service';
import { AuthService } from '../../core/services/auth.service';
import { ApplicationRisk } from '../../core/models/application-risk.model';
import { AuthSession, UserRole, toUserProfile } from '../../core/models/user-session.model';

describe('ReportsComponent (RBAC)', () => {
  let fixture: ComponentFixture<ReportsComponent>;
  let session$: BehaviorSubject<AuthSession | null>;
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
    criteriaBreakdown: [
      {
        indicatorCode: 'critical_vulnerabilities',
        observedValue: '2',
        normalizedValue: 0.4,
        weight: 0.25,
        contributionPoints: 10
      }
    ],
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
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser'], {
      session$: session$.asObservable()
    });
    authServiceSpy.getCurrentUser.and.callFake(() => session$.getValue()?.user ?? null);

    appDataServiceSpy = jasmine.createSpyObj<ApplicationDataService>(
      'ApplicationDataService',
      ['getApplicationById'],
      {
        applications$: new BehaviorSubject<ApplicationRisk[]>([sampleApp]).asObservable()
      }
    );
    appDataServiceSpy.getApplicationById.and.returnValue(sampleApp);

    await TestBed.configureTestingModule({
      imports: [ReportsComponent],
      providers: [
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ApplicationDataService, useValue: appDataServiceSpy },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();
  });

  it('deve exibir exportação em PDF e tabela detalhada de pesos para CISO, RISK_ANALYST e AUDITOR', () => {
    for (const role of ['CISO', 'RISK_ANALYST', 'AUDITOR'] as UserRole[]) {
      session$.next(makeSession(role));
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      expect(el.textContent).toContain('Imprimir / Exportar PDF');
      expect(el.textContent).toContain('Exibir tabela de critérios e pesos');
      expect(el.querySelector('.limited-access-banner')).toBeNull();
    }
  });

  it('deve exibir visão operacional limitada para SECURITY_OPERATOR (sem exportar PDF nem tabela de pesos)', () => {
    session$.next(makeSession('SECURITY_OPERATOR'));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).not.toContain('Imprimir / Exportar PDF');
    expect(el.textContent).not.toContain('Exibir tabela de critérios e pesos');
    expect(el.querySelector('.limited-access-banner')).not.toBeNull();
    expect(el.querySelector('.report-document')).not.toBeNull();
  });
});
