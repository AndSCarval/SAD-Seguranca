export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'CISO' | 'RISK_ANALYST' | 'AUDITOR' | 'SECURITY_OPERATOR';
  roleTitle: string;
  organization: string;
  department: string;
  avatarInitials: string;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
  authenticatedAt: string;
  expiresAt: string;
  isSimulatedAuth: boolean;
}
