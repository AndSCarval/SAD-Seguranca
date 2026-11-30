import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';
import { AppComponent } from './app.component';
import { AuthService } from './core/services/auth.service';
import { ApplicationDataService } from './core/services/application-data.service';
import { AuthSession } from './core/models/user-session.model';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let session$: BehaviorSubject<AuthSession | null>;
  let routerEvents$: Subject<NavigationEnd>;
  let authServiceMock: jasmine.SpyObj<AuthService>;
  let appDataServiceMock: jasmine.SpyObj<ApplicationDataService>;

  const sampleSession: AuthSession = {
    token: 'jwt-token',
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
    session$ = new BehaviorSubject<AuthSession | null>(null);
    routerEvents$ = new Subject<NavigationEnd>();

    authServiceMock = jasmine.createSpyObj<AuthService>(
      'AuthService',
      ['isAuthenticated', 'logout'],
      { session$: session$.asObservable() }
    );
    authServiceMock.isAuthenticated.and.callFake(() => session$.getValue() !== null);

    appDataServiceMock = jasmine.createSpyObj<ApplicationDataService>(
      'ApplicationDataService',
      ['resetToDefaults'],
      { summary$: new BehaviorSubject(null).asObservable() }
    );

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: ApplicationDataService, useValue: appDataServiceMock }
      ]
    }).compileComponents();

    const router = TestBed.inject(Router);
    spyOnProperty(router, 'events', 'get').and.returnValue(routerEvents$.asObservable());
    spyOnProperty(router, 'url', 'get').and.returnValue('/dashboard');

    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  it('não deve renderizar navbar nem sidebar antes da autenticação', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-navbar')).toBeNull();
    expect(el.querySelector('app-sidebar')).toBeNull();
  });

  it('deve exibir navbar e sidebar quando autenticado fora de /login e ocultar ao deslogar ou ir para /login', () => {
    session$.next(sampleSession);
    routerEvents$.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-navbar')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-sidebar')).not.toBeNull();

    // Rotas /login e /register não devem mostrar o shell
    routerEvents$.next(new NavigationEnd(2, '/login', '/login'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-navbar')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-sidebar')).toBeNull();

    routerEvents$.next(new NavigationEnd(3, '/register', '/register'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-navbar')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-sidebar')).toBeNull();

    // Volta para rota protegida e depois faz logout
    routerEvents$.next(new NavigationEnd(4, '/reports', '/reports'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-navbar')).not.toBeNull();

    session$.next(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-navbar')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-sidebar')).toBeNull();
  });
});
