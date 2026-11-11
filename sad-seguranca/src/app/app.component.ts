import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule, NavbarComponent, SidebarComponent],
  template: `
    <div class="app-layout" [class.login-mode]="isLoginPage">
      <!-- Barra Superior -->
      <app-navbar *ngIf="!isLoginPage"></app-navbar>

      <!-- Corpo Principal -->
      <div class="main-container">
        <!-- Barra Lateral de Navegação -->
        <app-sidebar *ngIf="!isLoginPage"></app-sidebar>

        <!-- Área de Conteúdo da Rota -->
        <main class="content-area" [class.full-width]="isLoginPage">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: [`
    .app-layout {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: #090d16;
      color: #f1f5f9;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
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

      &.full-width {
        max-width: 100%;
        margin: 0;
        padding: 0;
      }
    }

    .login-mode {
      background: #090d16;
    }
  `]
})
export class AppComponent implements OnInit {
  isLoginPage = false;

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        this.isLoginPage = event.urlAfterRedirects.includes('/login');
      });
  }
}
