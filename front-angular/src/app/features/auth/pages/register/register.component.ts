import { Component } from '@angular/core'
import { RouterModule } from '@angular/router'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { MatFormFieldModule } from '@angular/material/form-field'
import { FormsModule } from '@angular/forms'
import { MatIconModule } from '@angular/material/icon'
import { FormInputComponent } from '@/app/shared/components/form/input/input.component'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { AccountService } from '@/app/core/services/account.service'

@Component({
  selector: 'app-register',
  imports: [
    RouterModule,
    ButtonComponent,
    MatFormFieldModule,
    FormsModule,
    MatIconModule,
    FormInputComponent,
    TranslateModule,
  ],
  templateUrl: './register.component.html',
  styleUrl: '../../account.component.scss',
})
export class RegisterComponent {
  username: string = ''
  email: string = ''
  password: string = ''
  confirmPassword: string = ''
  errorMessage: string = ''
  successMessage: string = ''

  constructor(
    private accountService: AccountService,
    private translate: TranslateService
  ) {}

  onSubmit() {
    this.errorMessage = ''
    this.successMessage = ''
    this.accountService.register(this.username, this.email, this.password, this.confirmPassword).subscribe({
      next: () => {
        this.successMessage = this.translate.instant('auth.register.success')
      },
      error: (err) => {
        const error = err?.error
        if (typeof error === 'string') {
          this.errorMessage = error
        } else if (error?.message) {
          this.errorMessage = error.message
        } else {
          this.errorMessage = this.translate.instant('auth.register.error')
        }
      },
    })
  }
}
