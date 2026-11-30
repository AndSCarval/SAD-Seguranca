import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { NavbarComponent } from './navbar.component';
import { AuthService } from '../../../core/services/auth.service';
import { ApplicationDataService } from '../../../core/services/application-data.service';
import { AuthSession, UserRole, toUserProfile } from '../../../core/models/user-session.model';

describe('NavbarComponent', () => {
  let fixture: ComponentFixture<NavbarComponent>;
  let session$: BehaviorSubject<AuthSession | null>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let appDataServiceSpy: jasmine.SpyObj<ApplicationDataService>;

  const createSession = (name: string, email: string, role: UserRole): AuthSession => ({
    token: 'jwt-token',
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
    authenticatedAt: new Date().toISOString(),
    user: toUserProfile({
      id: 'user-1',
      name,
      email,
      role,
      active: true
    })
  });

  beforeEach(async () => {
    session$ = new BehaviorSubject<AuthSession | null>(null);
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['logout'], {
      session$: session$.asObservable()
    });
    appDataServiceSpy = jasmine.createSpyObj<ApplicationDataService>('ApplicationDataService', ['resetToDefaults']);

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ApplicationDataService, useValue: appDataServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
  });

  it('deve ocultar os dados do usuário quando não houver sessão e atualizar reativamente para os quatro perfis', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.user-pill')).toBeNull();

    const profiles: Array<{ name: string; email: string; role: UserRole; initials: string; title: string }> = [
      { name: 'Carlos Mendes', email: 'ciso@empresa.local', role: 'CISO', initials: 'CM', title: 'Chief Information Security Officer (CISO)' },
      { name: 'Mariana Costa', email: 'analista@empresa.local', role: 'RISK_ANALYST', initials: 'MC', title: 'Analista de Riscos e GRC' },
      { name: 'Roberto Silveira', email: 'auditor@empresa.local', role: 'AUDITOR', initials: 'RS', title: 'Auditor de Segurança da Informação' },
      { name: 'Ana Paula', email: 'secops@empresa.local', role: 'SECURITY_OPERATOR', initials: 'AP', title: 'Operador de Segurança da Informação' }
    ];

    for (const p of profiles) {
      session$.next(createSession(p.name, p.email, p.role));
      fixture.detectChanges();

      expect(el.querySelector('.user-pill')).not.toBeNull();
      expect(el.querySelector('.avatar')?.textContent?.trim()).toBe(p.initials);
      expect(el.querySelector('.user-name')?.textContent?.trim()).toBe(p.name);
      expect(el.querySelector('.user-role')?.textContent?.trim()).toBe(p.title);
    }

    session$.next(null);
    fixture.detectChanges();
    expect(el.querySelector('.user-pill')).toBeNull();
  });

  it('deve chamar authService.logout() ao clicar no botão de sair', () => {
    session$.next(createSession('Carlos Mendes', 'ciso@empresa.local', 'CISO'));
    fixture.detectChanges();

    const logoutBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.logout-btn');
    logoutBtn.click();

    expect(authServiceSpy.logout).toHaveBeenCalledTimes(1);
  });

  it('deve exibir o nome da aplicação como Aegis na barra superior', () => {
    const titleEl = fixture.nativeElement.querySelector('.brand-title') as HTMLElement | null;
    expect(titleEl?.textContent?.trim()).toBe('Aegis');
  });
});
