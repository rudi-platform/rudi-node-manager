/**
 * Represents OAuth2 provider configuration and endpoints
 */
export class OAuth2Provider {
  constructor({
    authorizationUri,
    tokenUri,
    userInfoUri,
    userInfoAuthenticationMethod,
    userNameAttribute,
    userRolesAttribute,
    jwkSetUri,
    issuerUri,
    logoutUri,
    attributeMappings,
    tokenManagement,
    roleConvertExpression,
    additionalParameters,
  } = {}) {
    this.authorizationUri = authorizationUri
    this.tokenUri = tokenUri
    this.userInfoUri = userInfoUri
    this.userInfoAuthenticationMethod = userInfoAuthenticationMethod
    this.userNameAttribute = userNameAttribute
    this.userRolesAttribute = userRolesAttribute
    this.jwkSetUri = jwkSetUri
    this.issuerUri = issuerUri
    this.logoutUri = logoutUri
    this.attributeMappings = attributeMappings || [] // Array of OAuth2AttributeMapping
    this.tokenManagement = tokenManagement // TokenManagement enum
    this.roleConvertExpression = roleConvertExpression
    this.additionalParameters = additionalParameters || {} // Object<string, string>
  }
}
