import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, ParamMap, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';
import { AuthSession } from '../../core/models/user-session.model';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let navigateByUrlSpy: jasmine.Spy;
  let queryParamMap$: BehaviorSubject<ParamMap>;

  const sampleSession: AuthSession = {
    token: 'jwt-valid',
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

  beforeEach(async () => {
    queryParamMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({}));
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['login']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamMap$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap({}) }
          }
        }
      ]
    }).compileComponents();

    const router = TestBed.inject(Router);
    navigateByUrlSpy = spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve iniciar com campos vazios, sem personas simuladas e com link para /register', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(component.email).toBe('');
    expect(component.password).toBe('');
    expect(el.querySelector('.quick-access')).toBeNull();
    expect(el.querySelectorAll('.chip-btn').length).toBe(0);

    const registerLink = el.querySelector('.auth-link') as HTMLAnchorElement | null;
    expect(registerLink).not.toBeNull();
    expect(registerLink?.textContent?.trim()).toBe('Cadastre-se');
    expect(registerLink?.getAttribute('href')).toBe('/register');
  });

  it('deve exibir aviso quando reason=session_expired estiver na URL', () => {
    queryParamMap$.next(convertToParamMap({ reason: 'session_expired' }));
    fixture.detectChanges();

    const warning: HTMLElement | null = fixture.nativeElement.querySelector('.session-warning');
    expect(warning).not.toBeNull();
    expect(warning?.textContent).toContain('Sua sessão expirou');
  });

  it('deve exibir confirmação e preencher e-mail (sem senha) quando registered=true estiver na URL', () => {
    queryParamMap$.next(
      convertToParamMap({
        registered: 'true',
        email: 'mariana.costa@organizacao.com.br'
      })
    );
    fixture.detectChanges();

    const success: HTMLElement | null = fixture.nativeElement.querySelector('.success-message');
    expect(success).not.toBeNull();
    expect(success?.textContent).toContain('Conta criada com sucesso');
    expect(component.email).toBe('mariana.costa@organizacao.com.br');
    expect(component.password).toBe('');
  });

  it('deve exigir e-mail e senha antes de chamar authService.login', () => {
    component.email = '   ';
    component.password = '';
    component.onLogin();
    fixture.detectChanges();

    expect(authServiceSpy.login).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('informe e-mail e senha');
  });

  it('deve autenticar, bloquear envios duplicados durante loading e navegar para /dashboard', () => {
    const login$ = new Subject<AuthSession>();
    authServiceSpy.login.and.returnValue(login$.asObservable());

    component.email = '  ciso@empresa.local ';
    component.password = 'SenhaForte@123';

    component.onLogin();
    fixture.detectChanges();

    expect(component.isLoading).toBeTrue();
    const submitBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.submit-btn');
    expect(submitBtn.disabled).toBeTrue();
    expect(submitBtn.textContent).toContain('Autenticando...');

    // Tentativa duplicada durante carregamento não deve disparar nova chamada
    component.onLogin();
    expect(authServiceSpy.login).toHaveBeenCalledTimes(1);
    expect(authServiceSpy.login).toHaveBeenCalledWith('ciso@empresa.local', 'SenhaForte@123');

    login$.next(sampleSession);
    login$.complete();
    fixture.detectChanges();

    expect(component.isLoading).toBeFalse();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/dashboard');
  });

  it('deve redirecionar para returnUrl seguro após login e ignorar returnUrl externo ou /login', () => {
    authServiceSpy.login.and.returnValue(of(sampleSession));

    queryParamMap$.next(convertToParamMap({ returnUrl: '/reports' }));
    component.email = 'ciso@empresa.local';
    component.password = 'Senha@123';
    component.onLogin();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/reports');

    navigateByUrlSpy.calls.reset();
    queryParamMap$.next(convertToParamMap({ returnUrl: '//malicioso.com' }));
    component.onLogin();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/dashboard');
  });

  it('deve exibir mensagens adequadas para erros 401, 403, 400 e falha de rede (status 0)', () => {
    const cases: Array<{ status: number; expectedText: string }> = [
      { status: 401, expectedText: 'E-mail ou senha incorretos.' },
      { status: 403, expectedText: 'Usuário inativo ou acesso negado.' },
      { status: 400, expectedText: 'Dados inválidos. Verifique o e-mail e a senha informados.' },
      { status: 0, expectedText: 'Não foi possível conectar ao servidor.' }
    ];

    component.email = 'ciso@empresa.local';
    component.password = 'Senha@123';

    for (const c of cases) {
      authServiceSpy.login.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: c.status, statusText: 'Error' }))
      );

      component.onLogin();
      fixture.detectChanges();

      expect(component.isLoading).toBeFalse();
      expect(component.errorMessage).toContain(c.expectedText);
    }
  });

  it('deve renderizar a marca Aegis na tela de login', () => {
    const titleEl = fixture.nativeElement.querySelector('.brand-header h1') as HTMLElement | null;
    const footerEl = fixture.nativeElement.querySelector('.footer-note') as HTMLElement | null;

    expect(titleEl?.textContent?.trim()).toBe('Aegis');
    expect(footerEl?.textContent?.trim()).toContain('Aegis');
  });
});
