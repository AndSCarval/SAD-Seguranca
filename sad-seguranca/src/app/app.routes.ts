import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { LoginComponent } from './features/login/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { SimulationComponent } from './features/simulation/simulation.component';
import { ReportsComponent } from './features/reports/reports.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
    title: 'Login Corporativo | Aegis'
  },
  {
    path: 'register',
    loadComponent: () => import('./features/register/register.component').then(m => m.RegisterComponent),
    canActivate: [guestGuard],
    title: 'Criar Conta | Aegis'
  },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard, permissionGuard('DASHBOARD_VIEW')],
    title: 'Dashboard Principal | Aegis'
  },
  {
    path: 'simulation',
    component: SimulationComponent,
    canActivate: [authGuard, permissionGuard('SIMULATIONS_EXECUTE')],
    title: 'Módulo de Simulação | Aegis'
  },
  {
    path: 'reports',
    component: ReportsComponent,
    canActivate: [authGuard, permissionGuard('REPORTS_VIEW')],
    title: 'Relatórios e Decisão | Aegis'
  },
  {
    path: 'users',
    loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent),
    canActivate: [authGuard, permissionGuard('USERS_MANAGE')],
    title: 'Gerenciar Usuários | Aegis'
  },
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
