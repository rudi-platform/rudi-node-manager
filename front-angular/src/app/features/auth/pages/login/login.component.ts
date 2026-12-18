import { Component, OnInit } from '@angular/core'
import { Router, RouterModule } from '@angular/router'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { MatFormFieldModule } from '@angular/material/form-field'
import { FormsModule } from '@angular/forms'
import { MatIconModule } from '@angular/material/icon'
import { FormInputComponent } from '@/app/shared/components/form/input/input.component'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { AccountService } from '@/app/core/services/account.service'
import { Oauth2Service } from '@/app/core/services/oauth2.service'
import { OAuth2AuthenticatorDescription } from '@/app/core/models/oauth2AuthenticatorDescription.type'
import { NgClass } from '@angular/common'
import { SafeUrlPipe } from '@/app/shared/pipes/safe-url.pipe'
import {ConfService} from '@/app/core/services/conf.service';
import {
  AuthenticatorCardComponent
} from '@/app/features/auth/components/authenticator-card/authenticator-card.component';

@Component({
  selector: 'app-login',
  imports: [
    RouterModule,
    ButtonComponent,
    MatFormFieldModule,
    FormsModule,
    MatIconModule,
    FormInputComponent,
    TranslateModule,
    AuthenticatorCardComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: '../../account.component.scss',
})
export class LoginComponent implements OnInit {
  username: string = ''
  password: string = ''
  errorMessage: string = ''

  oauth2Authenticators: OAuth2AuthenticatorDescription[] = []
  isolatedOauth2Authenticators: OAuth2AuthenticatorDescription[] = []

  enableNativeAuth: boolean = true

  constructor(
    private accountService: AccountService,
    private oAuth2Service: Oauth2Service,
    private confService: ConfService,
    private router: Router,
    private translate: TranslateService
  ) {}

  onSubmit() {
    this.errorMessage = ''
    this.accountService.login(this.username, this.password).subscribe({
      next: () => this.router.navigate(['/']),
      error: (err) => {
        const error = err?.error
        if (typeof error === 'string') {
          this.errorMessage = error
        } else if (error?.message) {
          this.errorMessage = error.message
        } else {
          this.errorMessage = this.translate.instant('auth.login.error')
        }
      },
    })
  }

  ngOnInit(): void {
    this.oAuth2Service.getOAuth2Authenticators().subscribe({
      next: (authenticators) => {
        this.oauth2Authenticators = authenticators.filter((authenticator) => !authenticator.viewSettings?.isolated)
        this.isolatedOauth2Authenticators = authenticators.filter(
          (authenticator) => !!authenticator.viewSettings?.isolated
        )
      },
      error: (err) => {
        const error = err?.error
        if (typeof error === 'string') {
          this.errorMessage = error
        } else if (error?.message) {
          this.errorMessage = error.message
        } else {
          this.errorMessage = this.translate.instant('auth.oauth2.loadingError')
        }
      },
    })

    this.confService.conf.subscribe({
      next: (conf) => {
        this.enableNativeAuth = conf?.isNativeAuthEnabled ?? true
        console.log('enableNativeAuth', this.enableNativeAuth)
      },
    })
  }

  protected handleClickOAuth2Login(authenticator: OAuth2AuthenticatorDescription) {
    console.log('handleClickOAuth2Login', authenticator)
  }
}
