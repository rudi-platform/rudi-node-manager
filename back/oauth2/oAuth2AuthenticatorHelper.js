import { randomUUID } from 'node:crypto'
import { logD, logE, logW } from '../utils/logger.js'
import { BadRequestError, RudiError, UnauthorizedError } from '../utils/errors.js'
import {
  CONSOLE_TOKEN_NAME,
  createFrontUserTokens,
  extractCookieFromReq,
  getConsoleCookieOpts,
  getFrontCookieOpts,
  PM_FRONT_TOKEN_NAME,
  REFRESH_TOKEN_NAME,
  refreshTokens,
} from '../utils/secu.js'
import { getFrontendUrl, getManagerJwtIssuer } from '../config/config.js'
import {
  dbGetUserByUsername,
  dbOpen,
  dbRegisterUser,
  dbUpdateUser,
  dbUpdateUserRoles,
  dbClose,
  dbGetUserRolesByUsername,
  dbSaveToken,
  dbRetrieveToken,
  dbUpdateToken,
  dbDeleteToken,
} from '../database/database.js'
import { ROLE_ADMIN, ROLE_EDIT, ROLE_MONITOR, ROLE_READ, ROLE_SU } from '../database/scripts/databaseConstants.js'
import { getAuthenticatorByName, getOAuth2AuthenticatorDescriptions } from './internal/oAuth2AuthenticatorRepository.js'
import { extractRoleIdentifiersFromClaims, resolveSubjectFromClaims } from './internal/oAuth2ClaimUtils.js'
import {
  buildAuthorizationUrl,
  validateCallbackPayload,
  resolveCallbackContext,
  fetchClaimsFromProvider,
  normalizeCallbackResult,
  refreshOAuth2Tokens,
  computeExpiresAt,
} from './oAuth2AuthenticatorService.js'
import {
  buildCurrentRequestUrl,
  createOAuth2ClientConfiguration,
  extractLogoutUri,
} from './internal/oAuth2ClientConfiguration.js'
import * as openidClient from 'openid-client'
import { shortenStateForLogs } from './internal/oAuth2StateStore.js'
import { getCandidateAuthenticatorsForIssuer, verifyTokenAndGetPayload } from './oAuth2TokenValidationService.js'
import { Token } from './model/token.js'

const mod = 'oAuth2AuthenticatorHelper'

const OAUTH2_ROLE_MAPPING = {
  rudi_rm_su: ROLE_SU,
  rudi_rm_admin: ROLE_ADMIN,
  rudi_rm_monitor: ROLE_MONITOR,
  rudi_rm_editor: ROLE_EDIT,
  rudi_rm_reader: ROLE_READ,
}

export const hasOAuth2AuthenticatorsConfigured = () => getOAuth2AuthenticatorDescriptions().length > 0

function mapAndNormalizeRoles(roles) {
  if (!Array.isArray(roles) || roles.length === 0) return [ROLE_READ]

  const mapped = roles.map((rawRole) => OAUTH2_ROLE_MAPPING[`${rawRole}`.trim()]).filter(Boolean)

  const uniqueMapped = [...new Set(mapped)]
  return uniqueMapped.length > 0 ? uniqueMapped : [ROLE_READ]
}

function normalizeDbRoles(roles) {
  if (Array.isArray(roles)) {
    return roles
  }
  if (!roles) {
    return []
  }

  return `${roles}`
    .split(',')
    .map((role) => role.trim())
    .filter(Boolean)
}

function toDbNullableString(value) {
  return value === undefined ? null : value
}

async function syncOAuth2User(callbackResult) {
  const fun = 'syncOAuth2User'
  const db = dbOpen()
  const tokenRoles = mapAndNormalizeRoles(callbackResult.rolesClaim)
  const emailFromClaims = toDbNullableString(callbackResult.email)
  try {
    const username = `${callbackResult.subject}`
    const existingUser = await dbGetUserByUsername(db, username) // NOSONAR
    if (!existingUser) {
      const randomPassword = randomUUID()
      const { id } = await dbRegisterUser(db, {
        username,
        email: emailFromClaims,
        password: randomPassword,
      })
      await dbUpdateUserRoles(db, { userId: id, username, roles: tokenRoles })
      return { id, username, email: emailFromClaims, roles: tokenRoles }
    }

    const existingRoles = normalizeDbRoles(await dbGetUserRolesByUsername(db, username))
    const rolesMerged = [...new Set([...existingRoles, ...tokenRoles])]

    const userEmail = emailFromClaims ?? toDbNullableString(existingUser.email)
    await dbUpdateUser(db, { id: existingUser.id, username, email: userEmail })
    await dbUpdateUserRoles(db, { userId: existingUser.id, username, roles: rolesMerged })

    return {
      id: existingUser.id,
      username,
      email: userEmail,
      roles: rolesMerged,
    }
  } catch (error) {
    logE(mod, fun, `Failed to synchronize OAuth2 user '${callbackResult?.subject}': ${error?.message}`)
    throw error
  } finally {
    dbClose(db)
  }
}
// -----------------------------------------------------------------------------
// Controller entry point: OAuth2 authorize redirect URL generation
// -----------------------------------------------------------------------------

export async function authenticateThroughAuthenticatorByName(authenticatorName) {
  const fun = 'authenticateThroughAuthenticatorByName'

  logD(mod, fun, `Redirecting to OAuth2 authenticator: ${authenticatorName}`)

  const authenticator = getAuthenticatorByName(authenticatorName)
  if (!authenticator) {
    logE(mod, fun, `Authenticator not found: ${authenticatorName}`)
    throw new BadRequestError(`Authenticator not found: ${authenticatorName}`, mod, fun)
  }

  const authorizationUrl = await buildAuthorizationUrl(authenticator)
  logD(mod, fun, `Redirecting to identity server URL: ${authorizationUrl}`)
  return authorizationUrl
}
// -----------------------------------------------------------------------------
// Controller entry point: OAuth2 authenticators configuration loading
// -----------------------------------------------------------------------------

export { getOAuth2AuthenticatorDescriptions } from './internal/oAuth2AuthenticatorRepository.js'
// -----------------------------------------------------------------------------
// Controller entry point: public/safe projection for UI consumption
// -----------------------------------------------------------------------------

export { filterValues } from './internal/oAuth2PublicView.js'
// -----------------------------------------------------------------------------
// Controller entry point: authenticator icon resource resolution
// -----------------------------------------------------------------------------

export { getOAuth2AuthenticatorDescriptionIcon } from './internal/oAuth2PublicView.js'
// -----------------------------------------------------------------------------
// Controller entry point: OAuth2 callback flow
// -----------------------------------------------------------------------------

export async function processOAuth2Callback({ code, state, req }) {
  const fun = 'processOAuth2Callback'
  validateCallbackPayload(code, state, fun)
  const { stateContext, authenticator } = resolveCallbackContext(state, fun)

  try {
    const { serverConfig } = await createOAuth2ClientConfiguration(authenticator)
    const currentUrl = buildCurrentRequestUrl(req)

    const checks = {
      expectedState: stateContext.state,
    }
    if (authenticator.requireProofKey) {
      checks.pkceCodeVerifier = stateContext.codeVerifier
    }

    const tokenSet = await openidClient.authorizationCodeGrant(serverConfig, currentUrl, checks)
    const idTokenClaims = tokenSet?.claims?.() || {}
    const claims = await fetchClaimsFromProvider(serverConfig, tokenSet, idTokenClaims)

    return normalizeCallbackResult(authenticator, claims, tokenSet, serverConfig)
  } catch (error) {
    logE(mod, fun, `OAuth2 callback processing failed for state='${shortenStateForLogs(state)}': ${error?.message}`)

    if (error instanceof BadRequestError || error instanceof UnauthorizedError) {
      throw error
    }

    throw new RudiError(
      'OAuth2 provider communication failed while processing callback',
      502,
      'Bad Gateway',
      'Failed to exchange authorization code with OAuth2 provider',
      mod,
      fun
    )
  }
}

function toManagerOAuth2User(callbackResult) {
  return {
    username: `${callbackResult.subject}`,
    email: callbackResult.email,
    roles: Array.isArray(callbackResult.rolesClaim) ? callbackResult.rolesClaim : [],
    authProvider: callbackResult.provider,
    authIssuer: callbackResult.issuer,
  }
}

/**
 * Build a Manager user from already validated OAuth2 JWT claims.
 * - resolves user identity from claims
 * - synchronizes user in DB (create/update + roles)
 * - returns a req.user-compatible object
 */
export async function buildManagerOAuth2UserFromValidatedClaims({ provider, claims }) {
  const fun = 'buildManagerOAuth2UserFromValidatedClaims'
  const authenticator = provider ? getAuthenticatorByName(provider) : undefined
  const { userNameAttribute, subject } = resolveSubjectFromClaims(claims, authenticator)

  if (!subject) {
    throw new UnauthorizedError(
      `OAuth2 token does not contain a usable user identifier claim ('${userNameAttribute}')`,
      mod,
      fun
    )
  }

  const rolesClaim = extractRoleIdentifiersFromClaims(claims, authenticator)

  const callbackResult = {
    provider: provider || 'oauth2-jwt',
    subject: `${subject}`,
    email: claims?.email,
    rolesClaim,
    issuer: claims?.iss,
    idToken: null,
    expiresAt: claims?.exp,
  }

  return await getUserFromCallbackResult(callbackResult)
}

async function getUserFromCallbackResult(callbackResult) {
  const syncedUser = await syncOAuth2User(callbackResult)

  return {
    ...toManagerOAuth2User(callbackResult),
    id: syncedUser.id,
    email: syncedUser.email,
    roles: normalizeDbRoles(syncedUser.roles),
  }
}

/**
 * Controller entry point: finalize OAuth2 callback into Manager auth cookies + front redirect.
 *
 * @param {object} params callback processing context
 * @param {*} params.req express request
 * @param {*} params.reply express response
 * @param {object} params.callbackResult normalized callback result
 * @returns {Promise<*>} express redirect response
 */
export async function completeOAuth2ManagerLogin({ req, reply, callbackResult }) {
  const user = await getUserFromCallbackResult(callbackResult)
  await new Promise((resolve, reject) => {
    req.login(user, { session: false }, (err) => {
      if (err) {
        return reject(err)
      }
      return resolve()
    })
  })
  const frontRedirectUrl = getFrontendUrl()

  if (callbackResult && callbackResult.idToken) {
    let token = new Token({
      id: null,
      userId: user.id,
      issuer: callbackResult.issuer,
      token: callbackResult.xToken,
      expiresAt: callbackResult.refreshTokenExpiresAt,
    })
    await dbSaveToken(null, token)
    return reply
      .cookie(CONSOLE_TOKEN_NAME, callbackResult.idToken, getConsoleCookieOpts(callbackResult.expiresAt))
      .cookie(PM_FRONT_TOKEN_NAME, callbackResult.idToken, getFrontCookieOpts(callbackResult.expiresAt))
      .cookie(REFRESH_TOKEN_NAME, callbackResult.xToken, getFrontCookieOpts(callbackResult.refreshTokenExpiresAt))
      .redirect(302, frontRedirectUrl)
  }

  const tokens = createFrontUserTokens(user)

  // save refreshToken is database only if OAuth2 authenticators are configured, otherwise it is not needed
  let token = new Token({
    id: null,
    userId: user.id,
    issuer: callbackResult.issuer,
    token: tokens.refreshToken,
    expiresAt: tokens.refreshTokenExpiration,
  })
  await dbSaveToken(null, token)

  return reply
    .cookie(CONSOLE_TOKEN_NAME, tokens.consoleToken, getConsoleCookieOpts(tokens.exp))
    .cookie(PM_FRONT_TOKEN_NAME, tokens.pmFrontToken, getFrontCookieOpts(tokens.exp))
    .cookie(REFRESH_TOKEN_NAME, tokens.refreshToken, getFrontCookieOpts(tokens.refreshTokenExpiration))
    .redirect(302, frontRedirectUrl)
}

export async function refreshAnyToken(req, refreshToken) {
  const fun = 'refreshAnyToken'
  // If no OAuth2 authenticators are configured, refresh the native tokens directly.
  if (!hasOAuth2AuthenticatorsConfigured()) {
    return refreshTokens(req)
  }

  let token = await dbRetrieveToken(null, refreshToken) // validate refresh token exists in database
  let now = Math.floor(Date.now() / 1000)
  if (token?.expiresAt < now) {
    logE(mod, fun, 'Refresh token is invalid or expired')
    throw new RudiError('Refresh token is invalid or expired', 401, 'Unauthorized', null, mod, fun)
  }

  if (token.issuer === getManagerJwtIssuer()) {
    logD(mod, fun, 'Refresh token is for native Manager token, no external refresh needed')
    return refreshTokens(req)
  }

  const candidateAuthenticators = getCandidateAuthenticatorsForIssuer(token.issuer)

  for (const authenticator of candidateAuthenticators) {
    try {
      let refreshedTokens = await refreshOAuth2Tokens(authenticator, refreshToken) // eslint-disable-line no-await-in-loop
      if (!refreshedTokens || (!refreshedTokens.id_token && !refreshedTokens.access_token)) {
        logE(mod, fun, `OAuth2 token refresh failed for '${authenticator?.name}': no token returned`)
        continue
      }

      let expireAt = computeExpiresAt(refreshedTokens.expires_in)
      let refreshTokenExpiration = token.expiresAt

      // If a new refresh token is returned, update the database with the new refresh token and expiration
      if (refreshedTokens.refresh_token) {
        refreshTokenExpiration = computeExpiresAt(refreshedTokens.expires_in * 10)

        // Update token in database with new refresh token and expiration
        token = new Token({
          id: token.id,
          userId: token.userId,
          issuer: token.issuer,
          token: refreshedTokens.refresh_token ?? refreshToken,
          expiresAt: refreshTokenExpiration,
        })

        // Update token in database with new refresh token and expiration
        await dbUpdateToken(null, token, refreshToken) // eslint-disable-line no-await-in-loop
      }

      return {
        pmFrontToken: refreshedTokens.id_token ?? refreshedTokens.access_token,
        consoleToken: refreshedTokens.id_token ?? refreshedTokens.access_token,
        xToken: token.token,
        exp: expireAt,
        refreshTokenExpiration: refreshTokenExpiration,
      }
    } catch (error) {
      logE(mod, fun, `OAuth2 token refresh failed for '${authenticator?.name}': ${error?.message || error}`)
      if (error?.causeCode === 'TOKEN_VALIDATION_UNAVAILABLE') {
        throw new RudiError(
          `OAuth2 token refresh unavailable for '${authenticator?.name}'`,
          503,
          'Service Unavailable',
          error?.message,
          mod,
          fun
        )
      }
    }
  }
}

export async function getLogoutUrlAndDeleteToken(req) {
  const fun = 'logout'
  let pmFrontToken = extractCookieFromReq(req, PM_FRONT_TOKEN_NAME)
  let refreshToken = extractCookieFromReq(req, REFRESH_TOKEN_NAME)

  if (!pmFrontToken) {
    logW(mod, fun, 'No cookie with auth token found')
    return
  }

  let { header, tokenIssuer, payload } = verifyTokenAndGetPayload(pmFrontToken)
  if (!tokenIssuer) {
    logW(mod, fun, 'No issuer found in token payload')
    return
  }

  if (tokenIssuer === getManagerJwtIssuer()) {
    await dbDeleteToken(null, refreshToken, tokenIssuer)
    logD(mod, fun, 'Logout for native Manager token, no external logout needed')
    return
  }

  const candidateAuthenticators = getCandidateAuthenticatorsForIssuer(tokenIssuer)
  if (candidateAuthenticators.length === 0) {
    logW(mod, fun, `No OAuth2 authenticator found for issuer '${tokenIssuer}'`)
    return
  }

  for (const authenticator of candidateAuthenticators) {
    try {
      // Here you would typically redirect the user to the logout endpoint
      // or perform a server-side request to log out the user from the provider.
      let logoutUrl = extractLogoutUri(authenticator)
      if (!logoutUrl) {
        logW(mod, fun, `No logout URL configured for authenticator, local logout only'`)
        continue
      }
      await dbDeleteToken(null, refreshToken, tokenIssuer) // eslint-disable-line no-await-in-loop
      return logoutUrl
    } catch (error) {
      logE(mod, fun, `Failed to process logout for authenticator '${authenticator.name}': ${error?.message || error}`)
    }
  }
}
