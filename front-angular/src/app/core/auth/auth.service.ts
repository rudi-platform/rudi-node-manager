import { Injectable } from '@angular/core'
import { Router } from '@angular/router'
import { BehaviorSubject } from 'rxjs'
import { AUTH_REFRESH_TOKEN_KEY, AUTH_TOKEN_KEY } from '@/app/core/constantes/AUTH'

@Injectable({ providedIn: 'root' })
export class AuthService {
  private token$ = new BehaviorSubject<string | null>(this.getAuthToken())

  constructor(private router: Router) {}

  private getAuthToken(): string | null {
    return this.getCookie(AUTH_TOKEN_KEY)
  }

  private getRefreshToken(): string | null {
    return this.getCookie(AUTH_REFRESH_TOKEN_KEY)
  }

  private getCookie(name: string): string | null {
    return (
      document.cookie
        ?.split('; ')
        ?.find((row) => row.startsWith(`${name}=`))
        ?.split('=')[1] ?? null
    )
  }

  get token() {
    return this.token$.asObservable()
  }

  get currentToken() {
    return this.token$.value
  }

  refreshToken() {
    this.token$.next(this.getAuthToken())
  }

  logout() {
    this.token$.next(null)
  }

  isLogged(): boolean {
    if (this.currentToken && !this.getAuthToken() && !this.getRefreshToken()) {
      this.logout()
      void this.router.navigate(['/auth/login'])
    }
    return !!this.currentToken
  }
}
