import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AuthenticationResponse,
  AuthenticationStatus,
  CreateUserAccountRequest,
  LoginRequest,
  RegisterAccountRequest,
  ResetPasswordRequest,
  UpdateUserAccountRequest,
  UserAccount,
} from '../domain/account.models';

@Injectable({ providedIn: 'root' })
export class AccountApiGateway {
  private readonly http = inject(HttpClient);

  getStatus(): Observable<AuthenticationStatus> {
    return this.http.get<AuthenticationStatus>('/api/v1/auth/status');
  }

  getCurrentAccount(): Observable<UserAccount> {
    return this.http.get<UserAccount>('/api/v1/auth/me');
  }

  register(request: RegisterAccountRequest): Observable<AuthenticationResponse> {
    return this.http.post<AuthenticationResponse>('/api/v1/auth/register', request);
  }

  login(request: LoginRequest): Observable<AuthenticationResponse> {
    return this.http.post<AuthenticationResponse>('/api/v1/auth/login', request);
  }

  listAccounts(): Observable<UserAccount[]> {
    return this.http.get<UserAccount[]>('/api/v1/accounts');
  }

  getAccount(accountId: string): Observable<UserAccount> {
    return this.http.get<UserAccount>(`/api/v1/accounts/${encodeURIComponent(accountId)}`);
  }

  createAccount(request: CreateUserAccountRequest): Observable<UserAccount> {
    return this.http.post<UserAccount>('/api/v1/accounts', request);
  }

  updateAccount(accountId: string, request: UpdateUserAccountRequest): Observable<UserAccount> {
    return this.http.put<UserAccount>(
      `/api/v1/accounts/${encodeURIComponent(accountId)}`,
      request
    );
  }

  resetPassword(accountId: string, request: ResetPasswordRequest): Observable<void> {
    return this.http.put<void>(
      `/api/v1/accounts/${encodeURIComponent(accountId)}/password`,
      request
    );
  }

  deleteAccount(accountId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/accounts/${encodeURIComponent(accountId)}`);
  }
}
