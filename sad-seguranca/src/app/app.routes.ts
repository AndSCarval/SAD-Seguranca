import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/login/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { SimulationComponent } from './features/simulation/simulation.component';
import { ReportsComponent } from './features/reports/reports.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    title: 'Login Corporativo | SAD-Segurança'
  },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard],
    title: 'Dashboard Principal | SAD-Segurança'
  },
  {
    path: 'simulation',
    component: SimulationComponent,
    canActivate: [authGuard],
    title: 'Módulo de Simulação | SAD-Segurança'
  },
  {
    path: 'reports',
    component: ReportsComponent,
    canActivate: [authGuard],
    title: 'Relatórios e Decisão | SAD-Segurança'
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
