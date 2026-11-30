export type UserRole = 'CISO' | 'RISK_ANALYST' | 'AUDITOR' | 'SECURITY_OPERATOR';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UserRoleOption {
  value: UserRole;
  label: string;
}

export const VALID_USER_ROLES: readonly UserRole[] = [
  'CISO',
  'RISK_ANALYST',
  'AUDITOR',
  'SECURITY_OPERATOR'
];

export const USER_ROLE_OPTIONS: readonly UserRoleOption[] = [
  { value: 'CISO', label: 'Diretor de Segurança da Informação' },
  { value: 'RISK_ANALYST', label: 'Analista de Riscos' },
  { value: 'AUDITOR', label: 'Auditor' },
  { value: 'SECURITY_OPERATOR', label: 'Operador de Segurança' }
];

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: UserProfileDto;
}

export interface UserProfile extends UserProfileDto {
  roleTitle: string;
  avatarInitials: string;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
  expiresAt: string;
  authenticatedAt: string;
}

export const ROLE_TITLES: Record<UserRole, string> = {
  CISO: 'Chief Information Security Officer (CISO)',
  RISK_ANALYST: 'Analista de Riscos e GRC',
  AUDITOR: 'Auditor de Segurança da Informação',
  SECURITY_OPERATOR: 'Operador de Segurança da Informação'
};

export function getRoleTitle(role: UserRole): string {
  return ROLE_TITLES[role] ?? role;
}

export function buildAvatarInitials(name: string, email?: string): string {
  const trimmedName = (name ?? '').trim();
  if (trimmedName.length > 0) {
    const parts = trimmedName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
  }

  const trimmedEmail = (email ?? '').trim();
  if (trimmedEmail.length > 0) {
    return trimmedEmail.slice(0, 2).toUpperCase();
  }

  return 'US';
}

export function toUserProfile(dto: UserProfileDto): UserProfile {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    role: dto.role,
    active: dto.active,
    roleTitle: getRoleTitle(dto.role),
    avatarInitials: buildAvatarInitials(dto.name, dto.email)
  };
}
