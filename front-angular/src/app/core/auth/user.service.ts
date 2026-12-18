import { Injectable } from '@angular/core'
import { BehaviorSubject } from 'rxjs'
import { AuthService } from '@/app/core/auth/auth.service'
import { HttpClient } from '@angular/common/http'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { ConnectedUser } from '@/app/core/models/user.type'

@Injectable({ providedIn: 'root' })
export class UserService {
  private user$ = new BehaviorSubject<ConnectedUser | null>(null)

  constructor(
    private http: HttpClient,
    private auth: AuthService
  ) {
    this.auth.token.subscribe(() => this.loadUser())
  }

  loadUser() {
    if (!this.auth.isLogged()) return

    this.http.get<ConnectedUser>(API_ENDPOINTS.auth.userInfo).subscribe({
      next: (user) => this.user$.next(user),
      error: () => {
        this.user$.next(null)
        this.auth.logout()
      }
    })
  }

  get currentUser() {
    return this.user$.value
  }
}
