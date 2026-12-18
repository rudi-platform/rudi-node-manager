export interface OAuth2AuthenticatorDescription {
  /**
   * Nom de l\'authentification OAuth2 utilisé comme clé
   */
  name?: string
  /**
   * Libellé de l\'authentification OAuth2, utilisé dans la documentation et les interfaces utilisateur
   */
  label?: string
  description?: string
  /**
   * URL du serveur d\'autorisation
   */
  serverUrl?: string
  /**
   * URL du serveur de retour
   */
  redirectUrl?: string
  /**
   * Identifiant du client OAuth2
   */
  clientId?: string
  /**
   * Secret du client OAuth2
   */
  clientSecret?: string
  /**
   * Méthode d\'authentification du client OAuth2. Peut être laissée vide lors de l\'utilisation d\'un fournisseur pré-défini.
   */
  clientAuthenticationMethod?: string
  /**
   * Indique si la méthode d\'autorisation OAuth2 nécessite une preuve de clé (PKCE)
   */
  requireProofKey?: boolean
  /**
   * Liste des scopes séparés par des espaces
   */
  scope?: string
  /**
   * Type de la méthode d\'autorisation OAuth2
   */
  authorizationGrantType?: OAuth2AuthorizationGrantType
  provider?: OAuth2Provider
  viewSettings?: ViewSettings
  hovered?: boolean;
}

export enum OAuth2AuthorizationGrantType {
  AUTHORIZATION_CODE = 'authorization_code',
  CLIENT_CREDENTIALS = 'client_credentials',
  PASSWORD = 'password',
  REFRESH_TOKEN = 'refresh_token',
}

export interface Link {
  /**
   * url de la description
   */
  url?: string
  /**
   * lien affiché
   */
  label?: string
}

export interface ViewSettings {
  /**
   * Indique si le serveur d\'identité doit être affiché dans un bloc séparé dans la documentation et les interfaces utilisateur
   */
  isolated?: boolean
  /**
   * Classe CSS à appliquer au bloc du serveur d\'identité dans la documentation et les interfaces utilisateur
   */
  cssClass?: string
  /**
   * URL de l\'icône de l\'authentification OAuth2
   */
  iconUrl?: string
  /**
   * URL de l\'icône de l\'authentification OAuth2 au survol
   */
  hoverIconUrl?: string
  links?: Array<Link>
}

export interface OAuth2Provider {
  authorizationUri?: string
  tokenUri?: string
  userInfoUri?: string
  userInfoAuthenticationMethod?: string
  userNameAttribute?: string
  jwkSetUri?: string
  issuerUri?: string
  logoutUri?: string
  attributeMappings?: Array<OAuth2AttributeMapping>
  tokenManagement?: TokenManagement
  roleConvertExpression?: string
  additionalParameters?: { [key: string]: string }
}

export interface OAuth2AttributeMapping {
  userAttribute?: UserAttribute
  oauth2Attribute?: string
}

export enum UserAttribute {
  LASTNAME = 'LASTNAME',
  FIRSTNAME = 'FIRSTNAME',
  EMAIL = 'EMAIL',
}

export enum TokenManagement {
  ALWAYS_PROVIDER = 'ALWAYS_PROVIDER',
  ALWAYS_RUDI = 'ALWAYS_RUDI',
  IF_POSSIBLE_PROVIDER = 'IF_POSSIBLE_PROVIDER',
}
