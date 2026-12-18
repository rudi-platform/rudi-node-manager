import { Component } from '@angular/core'
import { MatIconModule } from '@angular/material/icon'
import { MatMenuModule } from '@angular/material/menu'
import { TranslateModule } from '@ngx-translate/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { Router, RouterModule } from '@angular/router'
import { AuthService } from '@/app/core/auth/auth.service'
import { UserService } from '@/app/core/auth/user.service'
import { AccountService } from '@/app/core/services/account.service'

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [MatIconModule, MatMenuModule, TranslateModule, ButtonComponent, RouterModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  constructor(
    public auth: AuthService,
    public user: UserService,
    private accountService: AccountService,
    private router: Router
  ) {}

  logout() {
    this.accountService.logout().subscribe({
      next: (response) => {
        if(response.logoutUri?.startsWith('http')) {
          window.location.href = response.logoutUri
        }
        this.router.navigate(['/auth/login'])
      },
      error: () => this.router.navigate(['/auth/login']),
    })
  }
}
