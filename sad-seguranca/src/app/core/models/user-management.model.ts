import { UserRole } from './user-session.model';

export interface UserManagementDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface UserCreateRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UserUpdateRequest {
  name: string;
  role: UserRole;
}

export interface UserStatusUpdateRequest {
  active: boolean;
}
