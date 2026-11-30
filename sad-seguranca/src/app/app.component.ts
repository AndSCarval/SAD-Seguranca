import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs/operators';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule, NavbarComponent, SidebarComponent],
  template: `
    <div class="app-layout" [class.login-mode]="!showShell">
      <!-- Barra Superior -->
      <app-navbar *ngIf="showShell" class="sad-fade-in"></app-navbar>

      <!-- Corpo Principal -->
      <div class="main-container">
        <!-- Barra Lateral de Navegação -->
        <app-sidebar *ngIf="showShell" class="sad-fade-in"></app-sidebar>

        <!-- Área de Conteúdo da Rota -->
        <main class="content-area" [class.full-width]="!showShell">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: [`
    .app-layout {
      position: relative;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background:
        radial-gradient(circle at top left, rgba(212, 175, 55, 0.055), transparent 36%),
        radial-gradient(circle at bottom right, rgba(212, 175, 55, 0.045), transparent 36%),
        #090d16;
      color: #f1f5f9;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      box-shadow:
        inset 0 0 0 1px rgba(212, 175, 55, 0.16),
        inset 0 0 42px rgba(212, 175, 55, 0.045);

      &::before {
        content: '';
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 2px;
        background: linear-gradient(
          90deg,
          transparent 0%,
          rgba(212, 175, 55, 0.55) 25%,
          rgba(230, 200, 110, 0.72) 50%,
          rgba(212, 175, 55, 0.55) 75%,
          transparent 100%
        );
        pointer-events: none;
        z-index: 2000;
      }
    }

    .main-container {
      display: flex;
      flex: 1;
    }

    .content-area {
      flex: 1;
      overflow-y: auto;
      max-width: 1400px;
      margin: 0 auto;
      width: 100%;
      view-transition-name: sad-route-content;

      &.full-width {
        max-width: 100%;
        margin: 0;
        padding: 0;
        view-transition-name: none;
      }
    }

    .login-mode {
      background: #090d16;
    }
  `]
})
export class AppComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  isLoginPage = this.isAuthRoute(this.router.url);
  isAuthenticated = this.authService.isAuthenticated();

  get showShell(): boolean {
    return this.isAuthenticated && !this.isLoginPage;
  }

  ngOnInit(): void {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(event => {
        this.isLoginPage = this.isAuthRoute(event.urlAfterRedirects);
      });

    this.authService.session$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(session => {
        this.isAuthenticated = session !== null && this.authService.isAuthenticated();
      });
  }

  private isAuthRoute(url: string): boolean {
    return url.startsWith('/login') || url.startsWith('/register');
  }
}
