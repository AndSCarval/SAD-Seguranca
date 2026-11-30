import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { AuthSession, LoginResponse, UserProfileDto, toUserProfile } from '../models/user-session.model';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  const STORAGE_KEY = 'sad_seguranca_session';
  const apiUrl = environment.apiUrl;

  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let routerSpy: jasmine.SpyObj<Router>;

  const futureIso = (): string => new Date(Date.now() + 3600 * 1000).toISOString();

  const sampleUserDto: UserProfileDto = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Carlos Mendes',
    email: 'ciso@empresa.local',
    role: 'CISO',
    active: true
  };

  function authenticateWith(token = 'jwt-ativo-123'): void {
    authService.login('ciso@empresa.local', 'Senha@123').subscribe();
    const loginReq = httpMock.expectOne(`${apiUrl}/auth/login`);
    loginReq.flush({
      token,
      expiresAt: futureIso(),
      user: sampleUserDto
    } as LoginResponse);
  }

  beforeEach(() => {
    localStorage.clear();
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate'], { url: '/dashboard' });
    routerSpy.navigate.and.returnValue(Promise.resolve(true));

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerSpy },
        AuthService
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('não deve adicionar Bearer Token em POST /api/auth/login nem disparar session_expired no 401 de login', () => {
    authenticateWith('token-existente');

    let status = 0;
    http.post(`${apiUrl}/auth/login`, { email: 'x@x.local', password: 'err' }).subscribe({
      error: err => (status = err.status)
    });

    const req = httpMock.expectOne(`${apiUrl}/auth/login`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ message: 'Credenciais inválidas' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(routerSpy.navigate).not.toHaveBeenCalled();
    expect(authService.isAuthenticated()).toBeTrue();
  });

  it('não deve adicionar Bearer Token em POST /api/auth/register nem disparar session_expired no 401', () => {
    authenticateWith('token-existente');

    let status = 0;
    http.post(`${apiUrl}/auth/register`, {
      name: 'Mariana Costa',
      email: 'mariana@empresa.local',
      password: 'SenhaForte@2026',
      role: 'RISK_ANALYST'
    }).subscribe({
      error: err => (status = err.status)
    });

    const req = httpMock.expectOne(`${apiUrl}/auth/register`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ message: 'Erro' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(routerSpy.navigate).not.toHaveBeenCalled();
    expect(authService.isAuthenticated()).toBeTrue();
  });

  it('não deve enviar Bearer Token nem redirecionar em requisições externas fora de environment.apiUrl', () => {
    authenticateWith('token-interno');

    let status = 0;
    http.get('https://externo.exemplo.com/api/dados').subscribe({
      error: err => (status = err.status)
    });

    const req = httpMock.expectOne('https://externo.exemplo.com/api/dados');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(authService.isAuthenticated()).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('deve adicionar Authorization: Bearer <token> em chamadas protegidas para environment.apiUrl', () => {
    authenticateWith('token-protegido-abc');

    http.get(`${apiUrl}/applications`).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/applications`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-protegido-abc');
    req.flush([]);
  });

  it('deve anexar Bearer Token do localStorage em GET /api/auth/me durante restoreSession e apenas limpar sessão no 401', () => {
    const stored: AuthSession = {
      token: 'stored-restore-token',
      expiresAt: futureIso(),
      authenticatedAt: new Date(Date.now() - 60000).toISOString(),
      user: toUserProfile(sampleUserDto)
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    let restored: AuthSession | null | undefined;
    authService.restoreSession().subscribe(res => (restored = res));

    const meReq = httpMock.expectOne(`${apiUrl}/auth/me`);
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer stored-restore-token');
    meReq.flush({ message: 'Token inválido' }, { status: 401, statusText: 'Unauthorized' });

    expect(restored).toBeNull();
    expect(authService.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('deve limpar a sessão e redirecionar para /login?reason=session_expired ao receber 401 em rota protegida', () => {
    authenticateWith('token-expirado');

    let capturedStatus = 0;
    http.get(`${apiUrl}/applications`).subscribe({
      error: err => (capturedStatus = err.status)
    });

    const req = httpMock.expectOne(`${apiUrl}/applications`);
    req.flush({ message: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });

    expect(capturedStatus).toBe(401);
    expect(authService.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(routerSpy.navigate).toHaveBeenCalledTimes(1);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'session_expired' }
    });
  });

  it('não deve disparar múltiplos redirecionamentos quando várias requisições retornarem 401 simultaneamente', () => {
    let resolveNav!: (value: boolean) => void;
    routerSpy.navigate.and.returnValue(new Promise<boolean>(resolve => (resolveNav = resolve)));

    authenticateWith('token-revogado');

    let errorsCount = 0;
    http.get(`${apiUrl}/applications`).subscribe({ error: () => errorsCount++ });
    http.get(`${apiUrl}/assessments/applications/1`).subscribe({ error: () => errorsCount++ });
    http.get(`${apiUrl}/assessments/applications/2`).subscribe({ error: () => errorsCount++ });

    const reqs = [
      httpMock.expectOne(`${apiUrl}/applications`),
      httpMock.expectOne(`${apiUrl}/assessments/applications/1`),
      httpMock.expectOne(`${apiUrl}/assessments/applications/2`)
    ];

    reqs.forEach(r => r.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' }));

    expect(errorsCount).toBe(3);
    expect(authService.isAuthenticated()).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledTimes(1);

    resolveNav(true);
  });

  it('deve preservar a sessão e não redirecionar quando o backend retornar 403 Forbidden', () => {
    authenticateWith('token-sem-permissao');

    let capturedStatus = 0;
    http.delete(`${apiUrl}/applications/123`).subscribe({
      error: err => (capturedStatus = err.status)
    });

    const req = httpMock.expectOne(`${apiUrl}/applications/123`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-sem-permissao');
    req.flush({ message: 'Acesso negado' }, { status: 403, statusText: 'Forbidden' });

    expect(capturedStatus).toBe(403);
    expect(authService.isAuthenticated()).toBeTrue();
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });
});
