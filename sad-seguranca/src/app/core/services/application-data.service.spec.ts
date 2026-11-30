import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { ApplicationDataService } from './application-data.service';
import { ApplicationApiService } from './application-api.service';
import { AuthService } from './auth.service';
import { AuthSession, toUserProfile } from '../models/user-session.model';
import { ApplicationResponse, RiskAssessmentResponse } from '../models/api-contracts.model';

describe('ApplicationDataService (ciclo de sessão)', () => {
  let service: ApplicationDataService;
  let session$: BehaviorSubject<AuthSession | null>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let apiServiceSpy: jasmine.SpyObj<ApplicationApiService>;

  const makeSession = (id: string, token: string): AuthSession => ({
    token,
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
    authenticatedAt: new Date().toISOString(),
    user: toUserProfile({
      id,
      name: `Usuário ${id}`,
      email: `${id}@empresa.local`,
      role: 'CISO',
      active: true
    })
  });

  const sampleApp = (id: string, name: string): ApplicationResponse => ({
    id,
    code: `APP-${id}`,
    name,
    category: 'Financeiro',
    businessCriticality: 'ALTA',
    dataSensitivity: 'RESTRITO_LGPD',
    internetExposed: true,
    criticalVulnerabilities: 2,
    totalVulnerabilities: 5,
    incidentHistory: 1,
    daysSinceLastAudit: 120,
    userCount: 1500,
    active: true
  });

  const sampleAssessment = (applicationId: string, rpiScore: number): RiskAssessmentResponse => ({
    id: `assess-${applicationId}`,
    applicationId,
    methodologyVersionId: 'v1',
    rpiScore,
    initialPriority: 'P2',
    priority: 'P1',
    technicalDebtAlert: false,
    triggeredRules: [],
    criteriaBreakdown: [],
    createdAt: new Date().toISOString()
  });

  beforeEach(() => {
    session$ = new BehaviorSubject<AuthSession | null>(null);
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['isAuthenticated'], {
      session$: session$.asObservable()
    });
    authServiceSpy.isAuthenticated.and.callFake(() => session$.getValue() !== null);

    apiServiceSpy = jasmine.createSpyObj<ApplicationApiService>('ApplicationApiService', [
      'listActive',
      'getLatestAssessment'
    ]);

    TestBed.configureTestingModule({
      providers: [
        ApplicationDataService,
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ApplicationApiService, useValue: apiServiceSpy }
      ]
    });

    service = TestBed.inject(ApplicationDataService);
  });

  it('não deve chamar /api/applications antes da autenticação nem em initializePortfolio() deslogado', () => {
    expect(apiServiceSpy.listActive).not.toHaveBeenCalled();
    expect(service.getApplications()).toEqual([]);

    service.initializePortfolio();
    expect(apiServiceSpy.listActive).not.toHaveBeenCalled();
  });

  it('deve carregar a carteira ao autenticar e evitar chamadas duplicadas para a mesma sessão', () => {
    const s1 = makeSession('user-1', 'token-1');
    apiServiceSpy.listActive.and.returnValue(of([sampleApp('1', 'Portal Corporativo')]));
    apiServiceSpy.getLatestAssessment.and.returnValue(of(sampleAssessment('1', 82)));

    session$.next(s1);

    expect(apiServiceSpy.listActive).toHaveBeenCalledTimes(1);
    expect(service.getApplications().length).toBe(1);
    expect(service.getApplications()[0].name).toBe('Portal Corporativo');
    expect(service.getSummary().totalApplications).toBe(1);

    // Reemissão da mesma sessão (ex.: atualização de perfil em /api/auth/me) não recarrega novamente
    session$.next({ ...s1 });
    expect(apiServiceSpy.listActive).toHaveBeenCalledTimes(1);
  });

  it('deve limpar dados em memória no logout e recarregar carteira ao autenticar outro usuário', () => {
    apiServiceSpy.listActive.and.returnValue(of([sampleApp('1', 'Sistema Usuário 1')]));
    apiServiceSpy.getLatestAssessment.and.returnValue(of(sampleAssessment('1', 70)));

    session$.next(makeSession('user-1', 'token-1'));
    expect(service.getApplications().length).toBe(1);
    expect(service.getApplications()[0].name).toBe('Sistema Usuário 1');

    // Logout limpa imediatamente apps, centroides, perfis de cluster e resumo
    session$.next(null);
    expect(service.getApplications()).toEqual([]);
    expect(service.getCentroids()).toEqual([]);
    expect(service.getClusterProfiles()).toEqual([]);

    let latestSummary: unknown = 'unset';
    service.summary$.subscribe(s => (latestSummary = s));
    expect(latestSummary).toBeNull();

    // Novo login com outro usuário carrega a carteira correspondente sem resíduos anteriores
    apiServiceSpy.listActive.and.returnValue(of([sampleApp('2', 'Sistema Usuário 2')]));
    apiServiceSpy.getLatestAssessment.and.returnValue(of(sampleAssessment('2', 45)));

    session$.next(makeSession('user-2', 'token-2'));
    expect(apiServiceSpy.listActive).toHaveBeenCalledTimes(2);
    expect(service.getApplications().length).toBe(1);
    expect(service.getApplications()[0].name).toBe('Sistema Usuário 2');
  });

  it('deve cancelar carregamento em andamento se ocorrer logout antes da resposta da API', () => {
    const pendingList$ = new Subject<ApplicationResponse[]>();
    apiServiceSpy.listActive.and.returnValue(pendingList$.asObservable());

    session$.next(makeSession('user-1', 'token-1'));
    expect(apiServiceSpy.listActive).toHaveBeenCalledTimes(1);

    // Logout ocorre antes de a resposta HTTP retornar
    session$.next(null);

    pendingList$.next([sampleApp('1', 'Dado Obsoleto')]);
    pendingList$.complete();

    expect(service.getApplications()).toEqual([]);
  });
});
