import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  UserCreateRequest,
  UserManagementDto,
  UserStatusUpdateRequest,
  UserUpdateRequest
} from '../models/user-management.model';

@Injectable({
  providedIn: 'root'
})
export class UserManagementService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  listAll(): Observable<UserManagementDto[]> {
    return this.http.get<UserManagementDto[]>(this.baseUrl);
  }

  findById(id: string): Observable<UserManagementDto> {
    return this.http.get<UserManagementDto>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  create(payload: UserCreateRequest): Observable<UserManagementDto> {
    return this.http.post<UserManagementDto>(this.baseUrl, payload);
  }

  update(id: string, payload: UserUpdateRequest): Observable<UserManagementDto> {
    return this.http.put<UserManagementDto>(`${this.baseUrl}/${encodeURIComponent(id)}`, payload);
  }

  updateStatus(id: string, payload: UserStatusUpdateRequest): Observable<UserManagementDto> {
    return this.http.patch<UserManagementDto>(
      `${this.baseUrl}/${encodeURIComponent(id)}/status`,
      payload
    );
  }
}
