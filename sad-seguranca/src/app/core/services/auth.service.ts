import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Router } from '@angular/router';
import { AuthSession, UserProfile } from '../models/user-session.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  public readonly mockPersonas: UserProfile[] = [
    {
      id: 'USR-01',
      name: 'Dr. Carlos Mendes',
      email: 'ciso@organizacao.com.br',
      role: 'CISO',
      roleTitle: 'Chief Information Security Officer (CISO)',
      organization: 'Organização Corporativa S/A',
      department: 'Diretoria de Segurança da Informação & Riscos',
      avatarInitials: 'CM'
    },
    {
      id: 'USR-02',
      name: 'Mariana Costa',
      email: 'analista.grc@organizacao.com.br',
      role: 'RISK_ANALYST',
      roleTitle: 'Especialista em Gestão de Riscos e GRC',
      organization: 'Organização Corporativa S/A',
      department: 'Governança, Riscos e Conformidade (GRC)',
      avatarInitials: 'MC'
    },
    {
      id: 'USR-03',
      name: 'Roberto Silveira',
      email: 'auditor@organizacao.com.br',
      role: 'AUDITOR',
      roleTitle: 'Auditor Líder de Segurança Cibernética',
      organization: 'Organização Corporativa S/A',
      department: 'Auditoria Interna & Controles',
      avatarInitials: 'RS'
    }
  ];

  private sessionSubject = new BehaviorSubject<AuthSession | null>(null);
  public session$: Observable<AuthSession | null> = this.sessionSubject.asObservable();

  private readonly STORAGE_KEY = 'sad_seguranca_session';

  constructor(private router: Router) {
    this.restoreSession();
  }

  private restoreSession(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const session: AuthSession = JSON.parse(stored);
        this.sessionSubject.next(session);
        return;
      }
    } catch (e) {
      console.warn('Erro ao restaurar sessão simulada:', e);
    }

    // Sessão padrão inicial para facilitar demonstração acadêmica
    this.loginWithPersona(this.mockPersonas[0]);
  }

  public loginWithPersona(persona: UserProfile): void {
    const session: AuthSession = {
      token: 'mock-jwt-token-' + persona.id + '-' + Date.now(),
      user: persona,
      authenticatedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
      isSimulatedAuth: true
    };

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));
    this.sessionSubject.next(session);
  }

  public login(email: string, password?: string): boolean {
    const found = this.mockPersonas.find(p => p.email.toLowerCase() === email.toLowerCase());
    const persona = found || {
      id: 'USR-CUSTOM',
      name: email.split('@')[0],
      email: email,
      role: 'SECURITY_OPERATOR',
      roleTitle: 'Operador de Segurança da Informação',
      organization: 'Organização Corporativa S/A',
      department: 'SecOps',
      avatarInitials: email.substring(0, 2).toUpperCase()
    };

    this.loginWithPersona(persona);
    return true;
  }

  public logout(): void {
    localStorage.removeItem(this.STORAGE_KEY);
    this.sessionSubject.next(null);
    this.router.navigate(['/login']);
  }

  public isAuthenticated(): boolean {
    return this.sessionSubject.getValue() !== null;
  }

  public getCurrentUser(): UserProfile | null {
    const session = this.sessionSubject.getValue();
    return session ? session.user : null;
  }
}
