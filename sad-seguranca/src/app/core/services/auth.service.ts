import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  AuthSession,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  UserProfile,
  UserProfileDto,
  toUserProfile
} from '../models/user-session.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService implements OnDestroy {

  private readonly STORAGE_KEY = 'sad_seguranca_session';
  private readonly authUrl = `${environment.apiUrl}/auth`;

  private readonly sessionSubject = new BehaviorSubject<AuthSession | null>(null);
  public readonly session$: Observable<AuthSession | null> = this.sessionSubject.asObservable();

  private validationInFlight$: Observable<AuthSession | null> | null = null;
  private sessionGeneration = 0;
  private handlingSessionExpired = false;
  private destroyed = false;

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router
  ) {
    if (localStorage.getItem(this.STORAGE_KEY) !== null && !this.readValidStoredSession()) {
      this.clearSession();
      return;
    }

    // Agenda após a construção para evitar dependência circular com o authInterceptor via HttpClient.
    queueMicrotask(() => {
      if (!this.destroyed && this.hasPendingSessionValidation() && !this.isAuthenticated()) {
        this.restoreSession().subscribe();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  /**
   * Realiza autenticação na API (`POST /api/auth/login`) e persiste a sessão validada.
   */
  public login(email: string, password: string): Observable<AuthSession> {
    const payload: LoginRequest = {
      email: email.trim(),
      password
    };

    return this.http.post<LoginResponse>(`${this.authUrl}/login`, payload).pipe(
      map(response => {
        if (!response?.token || this.isTokenExpired(response.expiresAt) || response.user?.active === false) {
          this.clearSession();
          throw new Error('Resposta de autenticação inválida ou sessão expirada.');
        }

        const session: AuthSession = {
          token: response.token,
          expiresAt: response.expiresAt,
          user: toUserProfile(response.user),
          authenticatedAt: new Date().toISOString()
        };

        this.persistSession(session);
        return session;
      })
    );
  }

  /**
   * Realiza cadastro público de usuário (`POST /api/auth/register`) sem iniciar sessão nem emitir token.
   */
  public register(request: RegisterRequest): Observable<UserProfileDto> {
    const payload: RegisterRequest = {
      name: request.name.trim(),
      email: request.email.trim(),
      password: request.password,
      role: request.role
    };

    return this.http.post<UserProfileDto>(`${this.authUrl}/register`, payload);
  }

  /**
   * Restaura a sessão salva apenas após validar expiração local e confirmar o usuário em `GET /api/auth/me`.
   * O header Authorization é anexado pelo `authInterceptor`.
   */
  public restoreSession(): Observable<AuthSession | null> {
    if (this.isAuthenticated()) {
      return of(this.sessionSubject.getValue());
    }

    if (this.validationInFlight$) {
      return this.validationInFlight$;
    }

    const stored = this.readValidStoredSession();
    if (!stored) {
      this.clearSession();
      return of(null);
    }

    const expectedGeneration = this.sessionGeneration;

    const validation$ = this.http
      .get<UserProfileDto>(`${this.authUrl}/me`)
      .pipe(
        map(dto => {
          if (expectedGeneration !== this.sessionGeneration) {
            return this.sessionSubject.getValue();
          }

          if (!dto || !dto.active || this.isTokenExpired(stored.expiresAt)) {
            this.clearSession();
            return null;
          }

          const validatedSession: AuthSession = {
            token: stored.token,
            expiresAt: stored.expiresAt,
            user: toUserProfile(dto),
            authenticatedAt: stored.authenticatedAt || new Date().toISOString()
          };

          this.persistSession(validatedSession);
          return validatedSession;
        }),
        catchError(() => {
          if (expectedGeneration === this.sessionGeneration) {
            this.clearSession();
          }
          return of(null);
        }),
        finalize(() => {
          this.validationInFlight$ = null;
        }),
        shareReplay(1)
      );

    this.validationInFlight$ = validation$;
    return validation$;
  }

  /**
   * Atualiza os dados do usuário autenticado via `GET /api/auth/me`.
   * O header Authorization é anexado pelo `authInterceptor`.
   */
  public fetchCurrentUser(): Observable<UserProfile> {
    const candidate = this.getActiveOrStoredCandidate();
    if (!candidate) {
      this.clearSession();
      return throwError(() => new Error('Sessão ausente ou expirada.'));
    }

    const expectedGeneration = this.sessionGeneration;

    return this.http
      .get<UserProfileDto>(`${this.authUrl}/me`)
      .pipe(
        map(dto => {
          if (expectedGeneration !== this.sessionGeneration) {
            throw new Error('Sessão encerrada durante a validação.');
          }

          if (!dto || !dto.active || this.isTokenExpired(candidate.expiresAt)) {
            this.clearSession();
            throw new Error('Usuário inativo ou sessão expirada.');
          }

          const updatedSession: AuthSession = {
            token: candidate.token,
            expiresAt: candidate.expiresAt,
            user: toUserProfile(dto),
            authenticatedAt: candidate.authenticatedAt || new Date().toISOString()
          };

          this.persistSession(updatedSession);
          return updatedSession.user;
        }),
        catchError(err => {
          if (expectedGeneration === this.sessionGeneration) {
            this.clearSession();
          }
          return throwError(() => err);
        })
      );
  }

  /**
   * Encerra a sessão local e redireciona para a tela de login.
   */
  public logout(redirectToLogin = true): void {
    this.clearSession();
    if (redirectToLogin) {
      this.router.navigate(['/login']);
    }
  }

  /**
   * Remove os dados de sessão da memória e do localStorage sem redirecionar.
   */
  public clearSession(): void {
    this.sessionGeneration++;
    this.validationInFlight$ = null;
    localStorage.removeItem(this.STORAGE_KEY);
    this.sessionSubject.next(null);
  }

  /**
   * Trata respostas 401 de rotas protegidas limpando a sessão e redirecionando uma única vez.
   */
  public handleSessionExpired(): void {
    if (this.handlingSessionExpired) {
      return;
    }

    this.handlingSessionExpired = true;
    this.clearSession();

    const currentUrl = this.router.url ?? '';
    if (currentUrl.startsWith('/login')) {
      this.handlingSessionExpired = false;
      return;
    }

    Promise.resolve(
      this.router.navigate(['/login'], {
        queryParams: { reason: 'session_expired' }
      })
    ).finally(() => {
      this.handlingSessionExpired = false;
    });
  }

  public isAuthenticated(): boolean {
    const session = this.sessionSubject.getValue();
    if (!session) {
      return false;
    }

    if (this.isTokenExpired(session.expiresAt) || !session.user?.active) {
      this.clearSession();
      return false;
    }

    return true;
  }

  public getCurrentUser(): UserProfile | null {
    return this.isAuthenticated() ? this.sessionSubject.getValue()!.user : null;
  }

  public getToken(): string | null {
    return this.isAuthenticated() ? this.sessionSubject.getValue()!.token : null;
  }

  /**
   * Retorna o token ainda não validado persistido no localStorage (se não expirado),
   * utilizado pelo interceptor durante a validação inicial em `/api/auth/me`.
   */
  public getStoredToken(): string | null {
    return this.readValidStoredSession()?.token ?? null;
  }

  /**
   * Indica se há validação em curso ou token salvo pendente de confirmação com `/api/auth/me`.
   */
  public hasPendingSessionValidation(): boolean {
    return this.validationInFlight$ !== null || this.readValidStoredSession() !== null;
  }

  public isTokenExpired(expiresAt?: string | null): boolean {
    if (!expiresAt) {
      return true;
    }

    const expirationMs = Date.parse(expiresAt);
    if (Number.isNaN(expirationMs)) {
      return true;
    }

    return expirationMs <= Date.now();
  }

  private persistSession(session: AuthSession): void {
    this.sessionGeneration++;
    this.handlingSessionExpired = false;
    this.validationInFlight$ = null;
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));
    this.sessionSubject.next(session);
  }

  private getActiveOrStoredCandidate(): AuthSession | null {
    const current = this.sessionSubject.getValue();
    if (current && !this.isTokenExpired(current.expiresAt) && current.user?.active) {
      return current;
    }

    return this.readValidStoredSession();
  }

  private readValidStoredSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) {
        return null;
      }

      const parsed = JSON.parse(raw) as Partial<AuthSession> | null;
      if (!parsed || typeof parsed.token !== 'string' || parsed.token.trim().length === 0) {
        return null;
      }

      if (this.isTokenExpired(parsed.expiresAt)) {
        return null;
      }

      return parsed as AuthSession;
    } catch {
      return null;
    }
  }
}
