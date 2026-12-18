import { OAuth2Provider } from './oAuth2Provider.js'
import { ViewSettings } from './viewSettings.js'

/**
 * Represents a complete OAuth2 authenticator configuration
 */
export class OAuth2AuthenticatorDescription {
  constructor({
    name,
    label,
    description,
    serverUrl,
    redirectUrl,
    clientId,
    clientSecret,
    clientAuthenticationMethod,
    requireProofKey,
    scope,
    authorizationGrantType,
    provider,
    viewSettings,
  }) {
    this.name = name // string - clé de l'authentification OAuth2
    this.label = label // string - libellé
    this.description = description // string
    this.serverUrl = serverUrl // string - URL du serveur d'autorisation
    this.redirectUrl = redirectUrl // string - URL de retour
    this.clientId = clientId // string
    this.clientSecret = clientSecret // string
    this.clientAuthenticationMethod = clientAuthenticationMethod // string (peut être vide pour fournisseur pré-défini)
    this.requireProofKey = requireProofKey // boolean - PKCE
    this.scope = scope // string - scopes séparés par espaces
    this.authorizationGrantType = authorizationGrantType // AuthorizationGrantType enum
    this.provider = provider instanceof OAuth2Provider ? provider : new OAuth2Provider(provider || {})
    this.viewSettings = viewSettings instanceof ViewSettings ? viewSettings : new ViewSettings(viewSettings || {})
  }
}
