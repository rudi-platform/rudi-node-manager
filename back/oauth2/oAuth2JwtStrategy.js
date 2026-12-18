import { Strategy as PassportStrategy } from 'passport-strategy'
import { ExtractJwt } from 'passport-jwt'
import { logD } from '../utils/logger.js'
import { validateOAuth2ExternalToken } from './oAuth2TokenValidationService.js'
import { buildManagerOAuth2UserFromValidatedClaims } from './oAuth2AuthenticatorHelper.js'
import { extractCookieFromReq, PM_FRONT_TOKEN_NAME } from '../utils/secu.js'

export class OAuth2JwtStrategy extends PassportStrategy {
  here = 'OAuth2JwtStrategy'
  name = 'oauth2-jwt'

  constructor() {
    super()
  }

  verify = async (jwt) => {
    const fun = 'verify'
    logD(this.here, fun)

    const result = await validateOAuth2ExternalToken(jwt)
    if (!result?.valid) {
      const cause = result?.cause || 'TOKEN_INVALID'
      const err = new Error(`OAuth2 token rejected: ${cause}`)
      err.code = cause
      throw err
    }

    return {
      provider: result.provider,
      claims: result.claims,
    }
  }

  extractJwt = (req) => {
    let token = extractCookieFromReq(req, PM_FRONT_TOKEN_NAME)
    return token ?? ExtractJwt.fromAuthHeaderAsBearerToken()(req)
  }

  async authenticate(req) {
    const fun = 'authenticate'
    logD(this.here, fun)
    try {
      const jwt = this.extractJwt(req)

      const { provider, claims } = await this.verify(jwt)
      // user final compatible avec le reste du manager (username, roles, ...)
      const user = await buildManagerOAuth2UserFromValidatedClaims({ provider, claims })

      this.success(user)
    } catch (err) {
      this.fail(err)
    }
  }
}
