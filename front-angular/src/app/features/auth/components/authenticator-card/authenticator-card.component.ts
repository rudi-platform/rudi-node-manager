import { Component, Input } from '@angular/core'
import { OAuth2AuthenticatorDescription } from '@/app/core/models/oauth2AuthenticatorDescription.type'
import { SafeUrlPipe } from '@/app/shared/pipes/safe-url.pipe'
import { NgClass } from '@angular/common'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'

@Component({
  selector: 'app-authenticator-card',
  imports: [SafeUrlPipe, NgClass],
  templateUrl: './authenticator-card.component.html',
  styleUrl: './authenticator-card.component.scss',
})
export class AuthenticatorCardComponent {
  @Input() authenticator!: OAuth2AuthenticatorDescription
  @Input() showDescription: boolean = false
  @Input() showIndividualTitles: boolean = false

  handleClickOAuth2Login() {
    window.location.href = API_ENDPOINTS.oauth2.authenticateThroughAuthenticator(this.authenticator.name!)
  }
}
