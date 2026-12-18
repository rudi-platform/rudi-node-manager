import * as openidClient from 'openid-client'
import { UnauthorizedError } from '../utils/errors.js'
import { createOAuth2ClientConfiguration, normalizeScope } from './internal/oAuth2ClientConfiguration.js'
import { extractRoleIdentifiersFromClaims, resolveSubjectFromClaims } from './internal/oAuth2ClaimUtils.js'
import {
  consumeOAuth2StateContext,
  nowEpochMs,
  OAUTH2_STATE_TTL_MS,
  saveOAuth2StateContext,
  shortenStateForLogs,
} from './internal/oAuth2StateStore.js'

import { logD, logE } from '../utils/logger.js'
import { getAuthenticatorByName } from './internal/oAuth2AuthenticatorRepository.js'
import { BadRequestError } from '../utils/errors.js'

const mod = 'oAuth2AuthenticatorService'

/**
 * Exchange an IdP refresh token for new OAuth2 tokens without updating application state.
 *
 * @param {import('./model/oAuth2AuthenticatorDescription.js').OAuth2AuthenticatorDescription} authenticator
 *   Configuration of the authenticator that issued the refresh token.
 * @param {string} refreshToken Refresh token issued by the identity provider.
 * @returns {ReturnType<typeof openidClient.refreshTokenGrant>} Provider token response with expiration helpers.
 * @throws {BadRequestError} If the refresh token is missing or blank.
 * @throws {Error} If client configuration or the provider token exchange fails.
 */
export async function refreshOAuth2Tokens(authenticator, refreshToken) {
  if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
    throw new BadRequestError('Missing OAuth2 refresh token', mod, 'refreshOAuth2Tokens')
  }

  const { serverConfig } = await createOAuth2ClientConfiguration(authenticator)
  return await openidClient.refreshTokenGrant(serverConfig, refreshToken)
}

export async function buildAuthorizationUrl(authenticator) {
  const fun = 'buildAuthorizationUrl'
  const { serverConfig, redirectUri } = await createOAuth2ClientConfiguration(authenticator)

  const state = openidClient.randomState()
  let codeVerifier
  const authorizationParameters = {
    redirect_uri: redirectUri,
    scope: normalizeScope(authenticator.scope),
    state,
  }

  if (authenticator.requireProofKey) {
    codeVerifier = openidClient.randomPKCECodeVerifier()
    const codeChallenge = await openidClient.calculatePKCECodeChallenge(codeVerifier)
    authorizationParameters.code_challenge = codeChallenge
    authorizationParameters.code_challenge_method = 'S256'
  }

  const additionalParameters = authenticator?.provider?.additionalParameters
  if (additionalParameters && typeof additionalParameters === 'object') {
    Object.entries(additionalParameters).forEach(([key, value]) => {
      if (key && value !== undefined && value !== null) {
        authorizationParameters[key] = `${value}`
      }
    })
  }

  saveOAuth2StateContext(state, {
    state,
    authenticatorName: authenticator.name,
    codeVerifier,
    redirectUri,
    createdAtMs: nowEpochMs(),
    expiresAtMs: nowEpochMs() + OAUTH2_STATE_TTL_MS,
  })

  logD(mod, fun, `Stored OAuth2 state context for '${authenticator.name}' state='${shortenStateForLogs(state)}'`)

  const redirectUrl = openidClient.buildAuthorizationUrl(serverConfig, authorizationParameters)
  return redirectUrl.toString()
}

export async function fetchClaimsFromProvider(serverConfig, tokens, idTokenClaims) {
  const fun = 'fetchClaimsFromProvider'
  let claims = idTokenClaims || {}

  if (tokens?.access_token && serverConfig.serverMetadata().userinfo_endpoint && claims?.sub && !claims?.email) {
    try {
      const userInfoClaims = await openidClient.fetchUserInfo(serverConfig, tokens.access_token, `${claims.sub}`)
      claims = { ...userInfoClaims, ...claims }
    } catch (error) {
      logE(mod, fun, `Unable to fetch userinfo claims: ${error?.message || error}`)
    }
  }

  return claims
}

export function validateCallbackPayload(code, state, fun) {
  if (!code) {
    throw new BadRequestError('Missing OAuth2 callback parameter: code', mod, fun)
  }
  if (!state) {
    throw new BadRequestError('Missing OAuth2 callback parameter: state', mod, fun)
  }
}

export function resolveCallbackContext(state, fun) {
  const stateContext = consumeOAuth2StateContext(state)
  if (!stateContext) {
    throw new UnauthorizedError('OAuth2 callback state is invalid, expired, or already consumed', mod, fun)
  }

  const authenticator = getAuthenticatorByName(stateContext.authenticatorName)
  if (!authenticator) {
    throw new BadRequestError(`Authenticator not found: ${stateContext.authenticatorName}`, mod, fun)
  }

  return { stateContext, authenticator }
}

export function normalizeCallbackResult(authenticator, claims, tokenSet, serverConfig) {
  const { userNameAttribute, subject } = resolveSubjectFromClaims(claims, authenticator)

  if (!subject) {
    throw new UnauthorizedError(
      `OAuth2 callback does not contain a usable user identifier claim ('${userNameAttribute}')`,
      mod,
      'normalizeCallbackResult'
    )
  }

  const rolesClaim = extractRoleIdentifiersFromClaims(claims, authenticator)
  const expiresIn = tokenSet?.expiresIn?.()
  const expiresAt = computeExpiresAt(expiresIn)
  const refreshTokenExpiresAt = computeExpiresAt(expiresIn * 10)

  return {
    provider: authenticator.name,
    subject: `${subject}`,
    email: claims?.email,
    rolesClaim,
    issuer: claims?.iss || serverConfig?.serverMetadata?.().issuer,
    idToken: tokenSet?.id_token ?? null,
    xToken: tokenSet?.refresh_token ?? null,
    expiresAt,
    refreshTokenExpiresAt,
  }
}

export function computeExpiresAt(expireIn) {
  return Number.isFinite(expireIn) ? Math.floor(nowEpochMs() / 1000) + expireIn : undefined
}
