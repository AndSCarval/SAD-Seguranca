import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UserManagementService } from './user-management.service';
import { environment } from '../../../environments/environment';
import { UserManagementDto } from '../models/user-management.model';

describe('UserManagementService', () => {
  let service: UserManagementService;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.apiUrl}/users`;

  const sampleUser: UserManagementDto = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Mariana Costa',
    email: 'mariana.costa@organizacao.com.br',
    role: 'RISK_ANALYST',
    active: true,
    createdAt: '2026-11-30T14:00:00Z'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), UserManagementService]
    });

    service = TestBed.inject(UserManagementService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve listar usuários via GET /api/users', () => {
    let response: UserManagementDto[] | undefined;

    service.listAll().subscribe(res => (response = res));

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush([sampleUser]);

    expect(response).toEqual([sampleUser]);
  });

  it('deve consultar usuário por id via GET /api/users/{id}', () => {
    let response: UserManagementDto | undefined;

    service.findById(sampleUser.id).subscribe(res => (response = res));

    const req = httpMock.expectOne(`${baseUrl}/${sampleUser.id}`);
    expect(req.request.method).toBe('GET');
    req.flush(sampleUser);

    expect(response).toEqual(sampleUser);
  });

  it('deve cadastrar usuário via POST /api/users', () => {
    const payload = {
      name: 'Mariana Costa',
      email: 'mariana.costa@organizacao.com.br',
      password: 'SenhaForte@2026',
      role: 'RISK_ANALYST' as const
    };
    let response: UserManagementDto | undefined;

    service.create(payload).subscribe(res => (response = res));

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(sampleUser);

    expect(response).toEqual(sampleUser);
  });

  it('deve atualizar nome e perfil via PUT /api/users/{id}', () => {
    const payload = {
      name: 'Mariana Costa Silva',
      role: 'AUDITOR' as const
    };
    const updatedUser: UserManagementDto = { ...sampleUser, ...payload };
    let response: UserManagementDto | undefined;

    service.update(sampleUser.id, payload).subscribe(res => (response = res));

    const req = httpMock.expectOne(`${baseUrl}/${sampleUser.id}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(updatedUser);

    expect(response).toEqual(updatedUser);
  });

  it('deve atualizar situação lógica via PATCH /api/users/{id}/status', () => {
    const updatedUser: UserManagementDto = { ...sampleUser, active: false };
    let response: UserManagementDto | undefined;

    service.updateStatus(sampleUser.id, { active: false }).subscribe(res => (response = res));

    const req = httpMock.expectOne(`${baseUrl}/${sampleUser.id}/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: false });
    req.flush(updatedUser);

    expect(response).toEqual(updatedUser);
  });
});
