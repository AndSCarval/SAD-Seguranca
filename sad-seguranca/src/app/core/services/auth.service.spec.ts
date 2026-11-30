import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import {
  AuthSession,
  LoginResponse,
  RegisterRequest,
  UserProfileDto,
  buildAvatarInitials,
  getRoleTitle,
  toUserProfile
} from '../models/user-session.model';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  const STORAGE_KEY = 'sad_seguranca_session';
  const authUrl = `${environment.apiUrl}/auth`;

  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router> & { url: string };

  const futureIso = (offsetMs = 3600 * 1000): string =>
    new Date(Date.now() + offsetMs).toISOString();

  const pastIso = (offsetMs = 60 * 1000): string =>
    new Date(Date.now() - offsetMs).toISOString();

  const sampleUserDto: UserProfileDto = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Carlos Mendes',
    email: 'ciso@empresa.local',
    role: 'CISO',
    active: true
  };

  function createService(): AuthService {
    return TestBed.inject(AuthService);
  }

  beforeEach(() => {
    localStorage.clear();
    const spy = jasmine.createSpyObj<Router>('Router', ['navigate'], { url: '/dashboard' });
    spy.navigate.and.returnValue(Promise.resolve(true));
    routerSpy = spy as jasmine.SpyObj<Router> & { url: string };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerSpy },
        AuthService
      ]
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  describe('Model helpers', () => {
    it('deve mapear corretamente os títulos dos quatro perfis e gerar iniciais', () => {
      expect(getRoleTitle('CISO')).toBe('Chief Information Security Officer (CISO)');
      expect(getRoleTitle('RISK_ANALYST')).toBe('Analista de Riscos e GRC');
      expect(getRoleTitle('AUDITOR')).toBe('Auditor de Segurança da Informação');
      expect(getRoleTitle('SECURITY_OPERATOR')).toBe('Operador de Segurança da Informação');

      expect(buildAvatarInitials('Carlos Augusto Mendes')).toBe('CM');
      expect(buildAvatarInitials('Mariana')).toBe('MA');
      expect(buildAvatarInitials('   ', 'sec@empresa.local')).toBe('SE');

      const mapped = toUserProfile(sampleUserDto);
      expect(mapped.roleTitle).toBe('Chief Information Security Officer (CISO)');
      expect(mapped.avatarInitials).toBe('CM');
      expect(mapped.active).toBeTrue();
    });
  });

  describe('Inicialização sem sessão salva', () => {
    it('não deve fazer auto-login nem disparar requisições HTTP quando o localStorage estiver vazio', async () => {
      const service = createService();
      await Promise.resolve();

      httpMock.expectNone(`${authUrl}/me`);
      expect(service.isAuthenticated()).toBeFalse();
      expect(service.hasPendingSessionValidation()).toBeFalse();
      expect(service.getStoredToken()).toBeNull();
      expect(service.getCurrentUser()).toBeNull();
      expect(service.getToken()).toBeNull();

      let latestSession: AuthSession | null | undefined;
      service.session$.subscribe(session => (latestSession = session));
      expect(latestSession).toBeNull();
    });

    it('deve limpar sessão corrompida no localStorage sem chamar /api/auth/me', async () => {
      localStorage.setItem(STORAGE_KEY, '{json-invalido');

      const service = createService();
      await Promise.resolve();

      httpMock.expectNone(`${authUrl}/me`);
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(service.isAuthenticated()).toBeFalse();
      expect(service.hasPendingSessionValidation()).toBeFalse();
    });

    it('deve descartar sessão com expiresAt expirado sem chamar /api/auth/me', async () => {
      const expiredSession: AuthSession = {
        token: 'expired-jwt-token',
        expiresAt: pastIso(),
        authenticatedAt: pastIso(7200 * 1000),
        user: toUserProfile(sampleUserDto)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expiredSession));

      const service = createService();
      await Promise.resolve();

      httpMock.expectNone(`${authUrl}/me`);
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(service.isAuthenticated()).toBeFalse();
      expect(service.getStoredToken()).toBeNull();
    });
  });

  describe('login()', () => {
    it('deve autenticar via POST /api/auth/login, salvar sessão e atualizar session$', () => {
      const service = createService();
      const response: LoginResponse = {
        token: 'jwt-real-token-123',
        expiresAt: futureIso(),
        user: {
          id: '22222222-2222-2222-2222-222222222222',
          name: 'Mariana Costa',
          email: 'analista@empresa.local',
          role: 'RISK_ANALYST',
          active: true
        }
      };

      let received: AuthSession | undefined;
      service.login('  analista@empresa.local  ', 'SenhaForte@123').subscribe(session => {
        received = session;
      });

      const req = httpMock.expectOne(`${authUrl}/login`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        email: 'analista@empresa.local',
        password: 'SenhaForte@123'
      });
      req.flush(response);

      expect(received).toBeDefined();
      expect(received?.token).toBe('jwt-real-token-123');
      expect(received?.user.roleTitle).toBe('Analista de Riscos e GRC');
      expect(received?.user.avatarInitials).toBe('MC');
      expect(service.isAuthenticated()).toBeTrue();
      expect(service.getToken()).toBe('jwt-real-token-123');
      expect(service.getCurrentUser()?.email).toBe('analista@empresa.local');

      const savedRaw = localStorage.getItem(STORAGE_KEY);
      expect(savedRaw).not.toBeNull();
      const saved = JSON.parse(savedRaw!) as AuthSession;
      expect(saved.token).toBe('jwt-real-token-123');
    });

    it('deve propagar erro 401 e manter usuário não autenticado', () => {
      const service = createService();

      let capturedStatus = 0;
      service.login('invalido@empresa.local', 'errada').subscribe({
        error: err => (capturedStatus = err.status)
      });

      const req = httpMock.expectOne(`${authUrl}/login`);
      req.flush({ message: 'Credenciais inválidas' }, { status: 401, statusText: 'Unauthorized' });

      expect(capturedStatus).toBe(401);
      expect(service.isAuthenticated()).toBeFalse();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });
  });

  describe('restoreSession() e validação com /api/auth/me', () => {
    it('não deve considerar sessão autenticada antes da validação em GET /api/auth/me nem enviar Authorization manual', async () => {
      const storedSession: AuthSession = {
        token: 'stored-jwt-token',
        expiresAt: futureIso(),
        authenticatedAt: pastIso(60000),
        user: toUserProfile({ ...sampleUserDto, name: 'Nome Antigo' })
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession));

      const service = createService();

      expect(service.isAuthenticated()).toBeFalse();
      expect(service.hasPendingSessionValidation()).toBeTrue();
      expect(service.getStoredToken()).toBe('stored-jwt-token');

      await Promise.resolve();

      let secondCallResult: AuthSession | null | undefined;
      service.restoreSession().subscribe(res => (secondCallResult = res));

      const req = httpMock.expectOne(`${authUrl}/me`);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.has('Authorization')).toBeFalse();

      req.flush({
        ...sampleUserDto,
        name: 'Carlos Mendes Atualizado'
      });

      expect(service.isAuthenticated()).toBeTrue();
      expect(service.getCurrentUser()?.name).toBe('Carlos Mendes Atualizado');
      expect(secondCallResult?.user.name).toBe('Carlos Mendes Atualizado');
    });

    it('deve limpar a sessão se GET /api/auth/me retornar 401', async () => {
      const storedSession: AuthSession = {
        token: 'revoked-token',
        expiresAt: futureIso(),
        authenticatedAt: pastIso(60000),
        user: toUserProfile(sampleUserDto)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession));

      const service = createService();
      await Promise.resolve();

      const req = httpMock.expectOne(`${authUrl}/me`);
      req.flush({ message: 'Token inválido' }, { status: 401, statusText: 'Unauthorized' });

      expect(service.isAuthenticated()).toBeFalse();
      expect(service.getCurrentUser()).toBeNull();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('deve invalidar e limpar a sessão se /api/auth/me retornar usuário inativo', async () => {
      const storedSession: AuthSession = {
        token: 'inactive-user-token',
        expiresAt: futureIso(),
        authenticatedAt: pastIso(60000),
        user: toUserProfile(sampleUserDto)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession));

      const service = createService();
      await Promise.resolve();

      const req = httpMock.expectOne(`${authUrl}/me`);
      req.flush({ ...sampleUserDto, active: false });

      expect(service.isAuthenticated()).toBeFalse();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('não deve restaurar sessão se logout() for chamado enquanto /api/auth/me está em andamento', async () => {
      const storedSession: AuthSession = {
        token: 'in-flight-token',
        expiresAt: futureIso(),
        authenticatedAt: pastIso(60000),
        user: toUserProfile(sampleUserDto)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedSession));

      const service = createService();
      await Promise.resolve();

      const req = httpMock.expectOne(`${authUrl}/me`);

      service.logout();
      req.flush(sampleUserDto);

      expect(service.isAuthenticated()).toBeFalse();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
    });
  });

  describe('logout(), handleSessionExpired(), fetchCurrentUser() e expiração', () => {
    it('deve limpar localStorage, zerar session$ e redirecionar para /login no logout()', () => {
      const service = createService();
      service.login('ciso@empresa.local', 'Senha@123').subscribe();

      const req = httpMock.expectOne(`${authUrl}/login`);
      req.flush({
        token: 'valid-token',
        expiresAt: futureIso(),
        user: sampleUserDto
      } as LoginResponse);

      expect(service.isAuthenticated()).toBeTrue();

      service.logout();

      expect(service.isAuthenticated()).toBeFalse();
      expect(service.getCurrentUser()).toBeNull();
      expect(service.getToken()).toBeNull();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('deve redirecionar apenas uma vez em handleSessionExpired() concorrente e ignorar se já estiver em /login', async () => {
      let resolveNav!: (value: boolean) => void;
      routerSpy.navigate.and.returnValue(new Promise<boolean>(resolve => (resolveNav = resolve)));

      const service = createService();
      service.login('ciso@empresa.local', 'Senha@123').subscribe();
      httpMock.expectOne(`${authUrl}/login`).flush({
        token: 'valid-token',
        expiresAt: futureIso(),
        user: sampleUserDto
      } as LoginResponse);

      service.handleSessionExpired();
      service.handleSessionExpired();

      expect(service.isAuthenticated()).toBeFalse();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(routerSpy.navigate).toHaveBeenCalledTimes(1);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { reason: 'session_expired' }
      });

      resolveNav(true);
      await Promise.resolve();

      Object.defineProperty(routerSpy, 'url', { get: () => '/login?reason=session_expired' });
      service.handleSessionExpired();
      expect(routerSpy.navigate).toHaveBeenCalledTimes(1);
    });

    it('deve invalidar automaticamente uma sessão cujo expiresAt expire após o login', () => {
      jasmine.clock().install();
      try {
        const baseTime = new Date('2026-11-30T12:00:00.000Z');
        jasmine.clock().mockDate(baseTime);

        const service = createService();
        service.login('ciso@empresa.local', 'Senha@123').subscribe();

        const req = httpMock.expectOne(`${authUrl}/login`);
        req.flush({
          token: 'short-lived-token',
          expiresAt: new Date(baseTime.getTime() + 5000).toISOString(),
          user: sampleUserDto
        } as LoginResponse);

        expect(service.isAuthenticated()).toBeTrue();

        jasmine.clock().tick(6000);

        expect(service.isAuthenticated()).toBeFalse();
        expect(service.getToken()).toBeNull();
        expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      } finally {
        jasmine.clock().uninstall();
      }
    });

    it('deve atualizar os dados do usuário via fetchCurrentUser() sem anexar Authorization manualmente', () => {
      const service = createService();
      service.login('ciso@empresa.local', 'Senha@123').subscribe();

      httpMock.expectOne(`${authUrl}/login`).flush({
        token: 'refresh-token',
        expiresAt: futureIso(),
        user: sampleUserDto
      } as LoginResponse);

      let updatedName = '';
      service.fetchCurrentUser().subscribe(profile => (updatedName = profile.name));

      const meReq = httpMock.expectOne(`${authUrl}/me`);
      expect(meReq.request.headers.has('Authorization')).toBeFalse();
      meReq.flush({
        ...sampleUserDto,
        name: 'Carlos Henrique Mendes',
        role: 'AUDITOR'
      } as UserProfileDto);

      expect(updatedName).toBe('Carlos Henrique Mendes');
      expect(service.getCurrentUser()?.roleTitle).toBe('Auditor de Segurança da Informação');
      expect(service.getCurrentUser()?.avatarInitials).toBe('CM');
    });
  });

  describe('register()', () => {
    it('deve enviar POST /api/auth/register sem iniciar sessão nem gravar no localStorage', () => {
      const service = createService();
      const request: RegisterRequest = {
        name: '  Mariana Costa  ',
        email: '  mariana.costa@organizacao.com.br  ',
        password: 'SenhaForte@2026',
        role: 'RISK_ANALYST'
      };
      const expectedResponse: UserProfileDto = {
        id: '33333333-3333-3333-3333-333333333333',
        name: 'Mariana Costa',
        email: 'mariana.costa@organizacao.com.br',
        role: 'RISK_ANALYST',
        active: true
      };

      let received: UserProfileDto | undefined;
      service.register(request).subscribe(res => (received = res));

      const req = httpMock.expectOne(`${authUrl}/register`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        name: 'Mariana Costa',
        email: 'mariana.costa@organizacao.com.br',
        password: 'SenhaForte@2026',
        role: 'RISK_ANALYST'
      });
      req.flush(expectedResponse, { status: 201, statusText: 'Created' });

      expect(received).toEqual(expectedResponse);
      expect(service.isAuthenticated()).toBeFalse();
      expect(service.getCurrentUser()).toBeNull();
      expect(service.getToken()).toBeNull();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });
  });
});
