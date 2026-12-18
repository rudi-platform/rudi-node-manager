import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { tap } from 'rxjs/operators'
import { AuthService } from '../auth/auth.service'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import {LogoutResponse} from '@/app/core/models/logout.type';

@Injectable({ providedIn: 'root' })
export class AccountService {
  constructor(
    private http: HttpClient,
    private auth: AuthService
  ) {}

  login(username: string, password: string): Observable<void> {
    return this.http
      .post<void>(API_ENDPOINTS.auth.login, { username, password }, { withCredentials: true })
      .pipe(tap(() => this.auth.refreshToken()))
  }

  register(username: string, email: string, password: string, confirmPassword: string): Observable<void> {
    return this.http.post<void>(API_ENDPOINTS.auth.register, { username, email, password, confirmPassword })
  }

  changePassword(
    username: string,
    password: string,
    newPassword: string,
    confirmNewPassword: string
  ): Observable<void> {
    return this.http.put<void>(
      API_ENDPOINTS.auth.changePassword,
      { username, password, newPassword, confirmNewPassword },
      { withCredentials: true }
    )
  }

  logout(): Observable<LogoutResponse> {
    return this.http
      .get<LogoutResponse>(API_ENDPOINTS.auth.logout, { withCredentials: true })
      .pipe(tap({ next: () => this.auth.logout(), error: () => this.auth.logout() }))
  }

  refresh(): Observable<void> {
    return this.http.post<void>(API_ENDPOINTS.auth.refresh, null, { withCredentials: true })
  }
}
