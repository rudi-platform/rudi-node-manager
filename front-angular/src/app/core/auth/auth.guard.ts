import { Injectable } from '@angular/core'
import { CanActivate, Router } from '@angular/router'
import { AuthService } from '@/app/core/auth/auth.service'

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(
    private auth: AuthService,
    private router: Router
  ) {}

  canActivate() {
    if (!this.auth.isLogged()) {
      return this.router.createUrlTree(['/auth/login'])
    }
    return true
  }
}

@Injectable({ providedIn: 'root' })
export class NoAuthGuard implements CanActivate {
  constructor(
    private auth: AuthService,
    private router: Router
  ) {}

  canActivate() {
    if (this.auth.isLogged()) {
      return this.router.createUrlTree(['/'])
    }
    return true
  }
}
