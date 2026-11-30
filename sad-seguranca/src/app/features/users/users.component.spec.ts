import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { UsersComponent } from './users.component';
import { UserManagementService } from '../../core/services/user-management.service';
import { AuthService } from '../../core/services/auth.service';
import { AuthSession, toUserProfile } from '../../core/models/user-session.model';
import { UserManagementDto } from '../../core/models/user-management.model';

describe('UsersComponent', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let component: UsersComponent;
  let userManagementSpy: jasmine.SpyObj<UserManagementService>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let session$: BehaviorSubject<AuthSession | null>;

  const cisoSelf: UserManagementDto = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Carlos CISO',
    email: 'ciso@empresa.com.br',
    role: 'CISO',
    active: true,
    createdAt: '2026-11-28T10:00:00Z'
  };

  const analystUser: UserManagementDto = {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Mariana Costa',
    email: 'mariana@empresa.com.br',
    role: 'RISK_ANALYST',
    active: true,
    createdAt: '2026-11-29T12:30:00Z'
  };

  const secondCisoUser: UserManagementDto = {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Roberto CISO',
    email: 'roberto@empresa.com.br',
    role: 'CISO',
    active: true,
    createdAt: '2026-11-27T09:15:00Z'
  };

  const makeCisoSession = (): AuthSession => ({
    token: 'jwt-ciso',
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
    authenticatedAt: new Date().toISOString(),
    user: toUserProfile({
      id: cisoSelf.id,
      name: cisoSelf.name,
      email: cisoSelf.email,
      role: 'CISO',
      active: true
    })
  });

  beforeEach(async () => {
    session$ = new BehaviorSubject<AuthSession | null>(makeCisoSession());
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser'], {
      session$: session$.asObservable()
    });
    authServiceSpy.getCurrentUser.and.callFake(() => session$.getValue()?.user ?? null);

    userManagementSpy = jasmine.createSpyObj<UserManagementService>('UserManagementService', [
      'listAll',
      'create',
      'update',
      'updateStatus'
    ]);
    userManagementSpy.listAll.and.returnValue(of([cisoSelf, analystUser, secondCisoUser]));

    await TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        { provide: UserManagementService, useValue: userManagementSpy },
        { provide: AuthService, useValue: authServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UsersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve carregar e exibir tabela com nome, e-mail, perfil, situação e data de cadastro', () => {
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Carlos CISO');
    expect(text).toContain('ciso@empresa.com.br');
    expect(text).toContain('Diretor de Segurança da Informação');
    expect(text).toContain('Mariana Costa');
    expect(text).toContain('Analista de Riscos');
    expect(text).toContain('Ativo');
    expect(text).toContain('Você');
  });

  it('deve cadastrar novo usuário via modal e limpar a senha após salvar', () => {
    const created: UserManagementDto = {
      id: '44444444-4444-4444-4444-444444444444',
      name: 'Paulo Auditor',
      email: 'paulo.auditor@empresa.com.br',
      role: 'AUDITOR',
      active: true,
      createdAt: '2026-11-30T15:00:00Z'
    };
    userManagementSpy.create.and.returnValue(of(created));

    component.openCreateModal();
    fixture.detectChanges();

    component.userForm.setValue({
      name: '  Paulo Auditor  ',
      email: 'PAULO.AUDITOR@empresa.com.br',
      password: 'SenhaForte@2026',
      role: 'AUDITOR'
    });

    component.submitForm();
    fixture.detectChanges();

    expect(userManagementSpy.create).toHaveBeenCalledWith({
      name: 'Paulo Auditor',
      email: 'paulo.auditor@empresa.com.br',
      password: 'SenhaForte@2026',
      role: 'AUDITOR'
    });
    expect(component.isFormModalOpen).toBeFalse();
    expect(component.userForm.controls.password.value).toBe('');
    expect(component.users.some(u => u.email === 'paulo.auditor@empresa.com.br')).toBeTrue();
    expect(component.feedbackType).toBe('success');
  });

  it('deve exibir erro 409 no modal quando e-mail já estiver cadastrado', () => {
    userManagementSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'E-mail já cadastrado no sistema.' } }))
    );

    component.openCreateModal();
    component.userForm.setValue({
      name: 'Outro Usuário',
      email: 'mariana@empresa.com.br',
      password: 'SenhaForte@2026',
      role: 'AUDITOR'
    });

    component.submitForm();

    expect(component.isFormModalOpen).toBeTrue();
    expect(component.formErrorMessage).toContain('E-mail já cadastrado');
  });

  it('deve editar nome e perfil mantendo e-mail desabilitado e sem alterá-lo', () => {
    const updated: UserManagementDto = {
      ...analystUser,
      name: 'Mariana Costa Souza',
      role: 'SECURITY_OPERATOR'
    };
    userManagementSpy.update.and.returnValue(of(updated));

    component.openEditModal(analystUser);
    fixture.detectChanges();

    expect(component.userForm.controls.email.disabled).toBeTrue();
    expect(component.userForm.controls.password.disabled).toBeTrue();
    expect(component.userForm.controls.role.enabled).toBeTrue();

    component.userForm.patchValue({
      name: 'Mariana Costa Souza',
      role: 'SECURITY_OPERATOR'
    });

    component.submitForm();
    fixture.detectChanges();

    expect(userManagementSpy.update).toHaveBeenCalledWith(analystUser.id, {
      name: 'Mariana Costa Souza',
      role: 'SECURITY_OPERATOR'
    });
    expect(component.users.find(u => u.id === analystUser.id)?.role).toBe('SECURITY_OPERATOR');
    expect(component.feedbackType).toBe('success');
  });

  it('deve impedir alteração de perfil do próprio CISO ou do último CISO ativo', () => {
    component.openEditModal(cisoSelf);
    expect(component.userForm.controls.role.disabled).toBeTrue();
    expect(component.roleLockReason).toContain('próprio perfil CISO');

    component.closeModal(true);

    // Simula apenas 1 CISO ativo restante no sistema (outro CISO inativo)
    component.users = [
      { ...cisoSelf, active: false },
      secondCisoUser,
      analystUser
    ];
    component.openEditModal(secondCisoUser);
    expect(component.userForm.controls.role.disabled).toBeTrue();
    expect(component.roleLockReason).toContain('último CISO ativo');
  });

  it('deve exigir confirmação antes de ativar ou inativar usuário', () => {
    const confirmSpy = spyOn(window, 'confirm').and.returnValue(false);

    component.toggleUserStatus(analystUser);

    expect(confirmSpy).toHaveBeenCalled();
    expect(userManagementSpy.updateStatus).not.toHaveBeenCalled();

    confirmSpy.and.returnValue(true);
    const inactivated: UserManagementDto = { ...analystUser, active: false };
    userManagementSpy.updateStatus.and.returnValue(of(inactivated));

    component.toggleUserStatus(analystUser);

    expect(userManagementSpy.updateStatus).toHaveBeenCalledWith(analystUser.id, { active: false });
    expect(component.users.find(u => u.id === analystUser.id)?.active).toBeFalse();
    expect(component.feedbackType).toBe('success');
  });

  it('deve bloquear inativação da própria conta e do último CISO ativo', () => {
    expect(component.canToggleStatus(cisoSelf)).toBeFalse();

    const confirmSpy = spyOn(window, 'confirm');
    component.toggleUserStatus(cisoSelf);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(userManagementSpy.updateStatus).not.toHaveBeenCalled();
    expect(component.feedbackType).toBe('warning');

    component.users = [{ ...cisoSelf, active: false }, secondCisoUser];
    expect(component.canToggleStatus(secondCisoUser)).toBeFalse();
    expect(component.getStatusActionTooltip(secondCisoUser)).toContain('último CISO ativo');
  });

  it('deve exibir feedback adequado quando usuário não possuir perfil CISO (HTTP 403)', () => {
    userManagementSpy.listAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    component.loadUsers();

    expect(component.feedbackType).toBe('error');
    expect(component.feedbackMessage).toContain('Acesso negado');
  });
});
