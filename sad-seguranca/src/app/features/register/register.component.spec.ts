import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { RegisterComponent } from './register.component';
import { AuthService } from '../../core/services/auth.service';
import { USER_ROLE_OPTIONS, UserProfileDto } from '../../core/models/user-session.model';

describe('RegisterComponent', () => {
  let fixture: ComponentFixture<RegisterComponent>;
  let component: RegisterComponent;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let navigateSpy: jasmine.Spy;

  const createdUserDto: UserProfileDto = {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Mariana Costa',
    email: 'mariana.costa@organizacao.com.br',
    role: 'RISK_ANALYST',
    active: true
  };

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['register']);

    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy }
      ]
    }).compileComponents();

    const router = TestBed.inject(Router);
    navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('deve renderizar todos os campos, os 4 perfis amigáveis e o link para o login', () => {
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('input#name')).not.toBeNull();
    expect(el.querySelector('input#email')).not.toBeNull();
    expect(el.querySelector('input#password')).not.toBeNull();
    expect(el.querySelector('input#confirmPassword')).not.toBeNull();

    const selectEl = el.querySelector('select#role') as HTMLSelectElement | null;
    expect(selectEl).not.toBeNull();
    const optionValues = Array.from(selectEl!.options)
      .filter(opt => opt.value !== '')
      .map(opt => ({ value: opt.value, label: opt.textContent?.trim() }));

    expect(optionValues).toEqual(
      USER_ROLE_OPTIONS.map(o => ({ value: o.value, label: o.label }))
    );

    const loginLink = el.querySelector('.auth-link') as HTMLAnchorElement | null;
    expect(loginLink).not.toBeNull();
    expect(loginLink?.textContent?.trim()).toBe('Entrar');
    expect(loginLink?.getAttribute('href')).toBe('/login');
  });

  it('deve validar campos obrigatórios e rejeitar nome composto apenas por espaços', () => {
    component.registerForm.setValue({
      name: '    ',
      email: '',
      password: '',
      confirmPassword: '',
      role: ''
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(authServiceSpy.register).not.toHaveBeenCalled();
    expect(component.registerForm.get('name')?.hasError('blank')).toBeTrue();
    expect(component.getFieldErrorMessage('name')).toContain('Informe o nome completo');
    expect(component.getFieldErrorMessage('email')).toContain('Informe o e-mail');
    expect(component.getFieldErrorMessage('password')).toContain('Informe uma senha');
    expect(component.getConfirmPasswordErrorMessage()).toContain('Confirme a senha');
    expect(component.getFieldErrorMessage('role')).toContain('Selecione um perfil');
  });

  it('deve validar formato de e-mail, tamanho da senha (8..128), confirmação e perfil válido', () => {
    const emailCtrl = component.registerForm.get('email')!;
    emailCtrl.setValue('email-sem-dominio');
    emailCtrl.markAsTouched();
    expect(emailCtrl.hasError('email')).toBeTrue();
    expect(component.getFieldErrorMessage('email')).toContain('e-mail válido');

    const passCtrl = component.registerForm.get('password')!;
    passCtrl.setValue('1234567');
    passCtrl.markAsTouched();
    expect(passCtrl.hasError('minlength')).toBeTrue();
    expect(component.getFieldErrorMessage('password')).toContain('mínimo 8 caracteres');

    passCtrl.setValue('a'.repeat(129));
    expect(passCtrl.hasError('maxlength')).toBeTrue();

    passCtrl.setValue('SenhaForte@2026');
    const confirmCtrl = component.registerForm.get('confirmPassword')!;
    confirmCtrl.setValue('SenhaDiferente@2026');
    confirmCtrl.markAsTouched();
    expect(component.registerForm.hasError('passwordMismatch')).toBeTrue();
    expect(component.getConfirmPasswordErrorMessage()).toContain('não conferem');

    const roleCtrl = component.registerForm.get('role')!;
    roleCtrl.setValue('ADMIN');
    roleCtrl.markAsTouched();
    expect(roleCtrl.hasError('invalidRole')).toBeTrue();
  });

  it('deve enviar payload correto, impedir envios duplicados, não criar sessão e redirecionar para /login com e-mail', () => {
    const register$ = new Subject<UserProfileDto>();
    authServiceSpy.register.and.returnValue(register$.asObservable());

    component.registerForm.setValue({
      name: '  Mariana Costa  ',
      email: '  mariana.costa@organizacao.com.br  ',
      password: 'SenhaForte@2026',
      confirmPassword: 'SenhaForte@2026',
      role: 'RISK_ANALYST'
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(component.isLoading).toBeTrue();
    const submitBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.submit-btn');
    expect(submitBtn.disabled).toBeTrue();
    expect(submitBtn.textContent).toContain('Cadastrando...');

    // Tentativa duplicada durante requisição em andamento deve ser ignorada
    component.onSubmit();
    expect(authServiceSpy.register).toHaveBeenCalledTimes(1);
    expect(authServiceSpy.register).toHaveBeenCalledWith({
      name: 'Mariana Costa',
      email: 'mariana.costa@organizacao.com.br',
      password: 'SenhaForte@2026',
      role: 'RISK_ANALYST'
    });

    register$.next(createdUserDto);
    register$.complete();
    fixture.detectChanges();

    expect(component.isLoading).toBeFalse();
    expect(component.successMessage).toContain('Conta criada com sucesso');
    expect(localStorage.getItem('sad_seguranca_session')).toBeNull();
    expect(sessionStorage.length).toBe(0);
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: {
        registered: 'true',
        email: 'mariana.costa@organizacao.com.br'
      }
    });
  });

  it('deve tratar erros HTTP 400, 409, falha de conexão (0) e erro inesperado sem criar sessão', () => {
    component.registerForm.setValue({
      name: 'Mariana Costa',
      email: 'mariana.costa@organizacao.com.br',
      password: 'SenhaForte@2026',
      confirmPassword: 'SenhaForte@2026',
      role: 'RISK_ANALYST'
    });

    const cases: Array<{ error: HttpErrorResponse; expectedText: string }> = [
      {
        error: new HttpErrorResponse({
          status: 400,
          statusText: 'Bad Request',
          error: { details: ['A senha deve ter entre 8 e 128 caracteres'] }
        }),
        expectedText: 'A senha deve ter entre 8 e 128 caracteres'
      },
      {
        error: new HttpErrorResponse({ status: 409, statusText: 'Conflict' }),
        expectedText: 'Este e-mail já está cadastrado.'
      },
      {
        error: new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }),
        expectedText: 'Não foi possível conectar ao servidor.'
      },
      {
        error: new HttpErrorResponse({ status: 500, statusText: 'Internal Server Error' }),
        expectedText: 'Erro inesperado ao realizar o cadastro.'
      }
    ];

    for (const c of cases) {
      authServiceSpy.register.and.returnValue(throwError(() => c.error));

      component.onSubmit();
      fixture.detectChanges();

      expect(component.isLoading).toBeFalse();
      expect(component.errorMessage).toContain(c.expectedText);
      expect(localStorage.getItem('sad_seguranca_session')).toBeNull();
      expect(navigateSpy).not.toHaveBeenCalled();
    }
  });

  it('deve renderizar a marca Aegis na tela de cadastro', () => {
    const titleEl = fixture.nativeElement.querySelector('.brand-header h1') as HTMLElement | null;
    const footerEl = fixture.nativeElement.querySelector('.footer-note') as HTMLElement | null;

    expect(titleEl?.textContent?.trim()).toBe('Aegis');
    expect(footerEl?.textContent?.trim()).toContain('Aegis');
  });
});
