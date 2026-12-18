import { Component } from '@angular/core'
import { Router } from '@angular/router'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { FormInputComponent } from '@/app/shared/components/form/input/input.component'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { FormsModule } from '@angular/forms'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { MatIconModule } from '@angular/material/icon'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { AccountService } from '@/app/core/services/account.service'
import { UserService } from '@/app/core/auth/user.service'

@Component({
  selector: 'app-change-password',
  imports: [FormInputComponent, ButtonComponent, FormsModule, MatIconModule, TranslateModule],
  templateUrl: './change-password.component.html',
  styleUrl: '../../account.component.scss',
})
export class ChangePasswordComponent {
  oldPassword: string = ''
  newPassword: string = ''
  confirmPassword: string = ''
  errorMessage: string = ''

  constructor(
    private accountService: AccountService,
    private user: UserService,
    private router: Router,
    private readonly snackBarService: SnackBarService,
    private translate: TranslateService
  ) {}

  snackbar(message: string, level: Level): void {
    this.snackBarService.openSnackBar({ message, level }, 3000)
  }

  onSubmit() {
    this.errorMessage = ''
    const currentUser = this.user.currentUser
    if (!currentUser) {
      this.errorMessage = this.translate.instant('auth.changePassword.userNotLoaded')
      return
    }
    this.accountService
      .changePassword(currentUser.username, this.oldPassword, this.newPassword, this.confirmPassword)
      .subscribe({
        next: () => {
          this.router.navigate(['/']).then(() => {
            this.snackbar(this.translate.instant('auth.changePassword.success'), Level.SUCCESS)
          })
        },
        error: (err) => {
          const error = err?.error
          if (typeof error === 'string') {
            this.errorMessage = error
          } else if (error?.message) {
            this.errorMessage = error.message
          } else {
            this.errorMessage = this.translate.instant('auth.changePassword.error')
          }
        },
      })
  }
}
