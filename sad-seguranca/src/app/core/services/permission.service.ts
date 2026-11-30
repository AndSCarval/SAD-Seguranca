import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { UserRole } from '../models/user-session.model';

export type Permission =
  | 'DASHBOARD_VIEW'
  | 'APPLICATIONS_VIEW'
  | 'APPLICATIONS_CREATE'
  | 'APPLICATIONS_EDIT'
  | 'APPLICATIONS_INACTIVATE'
  | 'ASSESSMENTS_EXECUTE'
  | 'SIMULATIONS_EXECUTE'
  | 'REPORTS_VIEW'
  | 'REPORTS_FULL_VIEW'
  | 'ASSESSMENT_HISTORY_VIEW'
  | 'METHODOLOGY_VIEW'
  | 'USERS_MANAGE';

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  CISO: new Set<Permission>([
    'DASHBOARD_VIEW',
    'APPLICATIONS_VIEW',
    'APPLICATIONS_CREATE',
    'APPLICATIONS_EDIT',
    'APPLICATIONS_INACTIVATE',
    'ASSESSMENTS_EXECUTE',
    'SIMULATIONS_EXECUTE',
    'REPORTS_VIEW',
    'REPORTS_FULL_VIEW',
    'ASSESSMENT_HISTORY_VIEW',
    'METHODOLOGY_VIEW',
    'USERS_MANAGE'
  ]),
  RISK_ANALYST: new Set<Permission>([
    'DASHBOARD_VIEW',
    'APPLICATIONS_VIEW',
    'APPLICATIONS_CREATE',
    'APPLICATIONS_EDIT',
    'ASSESSMENTS_EXECUTE',
    'SIMULATIONS_EXECUTE',
    'REPORTS_VIEW',
    'REPORTS_FULL_VIEW',
    'ASSESSMENT_HISTORY_VIEW',
    'METHODOLOGY_VIEW'
  ]),
  AUDITOR: new Set<Permission>([
    'DASHBOARD_VIEW',
    'APPLICATIONS_VIEW',
    'REPORTS_VIEW',
    'REPORTS_FULL_VIEW',
    'ASSESSMENT_HISTORY_VIEW',
    'METHODOLOGY_VIEW'
  ]),
  SECURITY_OPERATOR: new Set<Permission>([
    'DASHBOARD_VIEW',
    'APPLICATIONS_VIEW',
    'APPLICATIONS_CREATE',
    'APPLICATIONS_EDIT',
    'REPORTS_VIEW',
    'METHODOLOGY_VIEW'
  ])
};

@Injectable({
  providedIn: 'root'
})
export class PermissionService {
  private readonly authService = inject(AuthService);

  getCurrentRole(): UserRole | null {
    return this.authService.getCurrentUser()?.role ?? null;
  }

  hasRole(role: UserRole): boolean {
    return this.getCurrentRole() === role;
  }

  hasAnyRole(roles: readonly UserRole[]): boolean {
    const currentRole = this.getCurrentRole();
    return currentRole !== null && roles.includes(currentRole);
  }

  hasPermission(permission: Permission): boolean {
    const role = this.getCurrentRole();
    return role !== null && this.roleHasPermission(role, permission);
  }

  hasAnyPermission(permissions: readonly Permission[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }

  can$(permission: Permission): Observable<boolean> {
    return this.authService.session$.pipe(
      map(session => {
        const role = session?.user?.role;
        return role ? this.roleHasPermission(role, permission) : false;
      })
    );
  }

  canCreateApplication(): boolean {
    return this.hasPermission('APPLICATIONS_CREATE');
  }

  canEditApplication(): boolean {
    return this.hasPermission('APPLICATIONS_EDIT');
  }

  canInactivateApplication(): boolean {
    return this.hasPermission('APPLICATIONS_INACTIVATE');
  }

  canEvaluateRisk(): boolean {
    return this.hasPermission('ASSESSMENTS_EXECUTE');
  }

  canRunSimulation(): boolean {
    return this.hasPermission('SIMULATIONS_EXECUTE');
  }

  canViewReports(): boolean {
    return this.hasPermission('REPORTS_VIEW');
  }

  canViewFullReports(): boolean {
    return this.hasPermission('REPORTS_FULL_VIEW');
  }

  canViewAssessmentHistory(): boolean {
    return this.hasPermission('ASSESSMENT_HISTORY_VIEW');
  }

  canManageUsers(): boolean {
    return this.hasPermission('USERS_MANAGE');
  }

  private roleHasPermission(role: UserRole, permission: Permission): boolean {
    return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
  }
}
