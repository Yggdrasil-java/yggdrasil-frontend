import { YggdrasilRole } from './security.models';

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roles: YggdrasilRole[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface RegisterAccountRequest {
  username: string;
  email: string;
  fullName: string;
  password: string;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface AuthenticationStatus {
  hasAccounts: boolean;
  securityEnabled: boolean;
}

export interface AuthenticationResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  account: UserAccount;
}

export interface CreateUserAccountRequest {
  username: string;
  email: string;
  fullName: string;
  password: string;
  roles: YggdrasilRole[];
  active: boolean;
}

export interface UpdateUserAccountRequest {
  email: string;
  fullName: string;
  roles: YggdrasilRole[];
  active: boolean;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface RoleDescriptor {
  role: YggdrasilRole;
  label: string;
  description: string;
  badgeClass: string;
}

export const ROLE_DESCRIPTORS: RoleDescriptor[] = [
  {
    role: 'ADMIN',
    label: 'ADMIN',
    description: 'Gestão total de Contas, Mandators, API Keys, Webhooks e Observabilidade.',
    badgeClass: 'badge-champion',
  },
  {
    role: 'APPROVER',
    label: 'APPROVER',
    description: 'Revisa Change Reports, aprova/rejeita promoções 4-Eyes e executa rollback.',
    badgeClass: 'badge-challenger',
  },
  {
    role: 'AUTHOR',
    label: 'AUTHOR',
    description: 'Cria e edita Modelos, Regras, Counters, Listas e solicita promoções.',
    badgeClass: 'badge-info',
  },
  {
    role: 'VIEWER',
    label: 'VIEWER',
    description: 'Acesso somente leitura a modelos, simulações, histórico e dashboards.',
    badgeClass: 'badge-archived',
  },
];
