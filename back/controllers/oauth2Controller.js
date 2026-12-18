// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------
import {
  getOAuth2AuthenticatorDescriptions,
  filterValues,
  getOAuth2AuthenticatorDescriptionIcon,
  authenticateThroughAuthenticatorByName,
  processOAuth2Callback,
  completeOAuth2ManagerLogin,
  refreshAnyToken,
} from '../oauth2/oAuth2AuthenticatorHelper.js'
import { extractValidateTokenInput, validateOAuth2ExternalToken } from '../oauth2/oAuth2TokenValidationService.js'
import { logD, logE } from '../utils/logger.js'
import { BadRequestError, RudiError, UnauthorizedError } from '../utils/errors.js'
import {
  CONSOLE_TOKEN_NAME,
  extractCookieFromReq,
  getFrontCookieOpts,
  PM_FRONT_TOKEN_NAME,
  REFRESH_TOKEN_NAME,
  refreshTokens,
} from '../utils/secu.js'
import { normalizeForComparison } from '../oauth2/internal/oAuth2ClaimUtils.js'
import { refreshOAuth2Tokens } from '../oauth2/oAuth2AuthenticatorService.js'

// -------------------------------------------------------------------------------------------------
// Constants
// -------------------------------------------------------------------------------------------------
const mod = 'oauth2Controller'
const OAUTH2_ACTION_LOGIN = 'login'
const OAUTH2_ACTION_QUERY_KEY = 'action'

// -------------------------------------------------------------------------------------------------
// Controllers
// -------------------------------------------------------------------------------------------------

/**
 * GET /oauth2/authenticators
 * Récupère la liste des authenticateurs OAuth2 configurés (version publique sans secrets)
 * Utilisé par le frontend pour afficher les boutons de connexion OAuth2
 */
export function getOAuth2Authenticators(req, reply) {
  const fun = 'getOAuth2Authenticators'

  logD(mod, fun, 'Fetching OAuth2 authenticators for frontend')

  // Charger tous les authenticateurs depuis la configuration
  const allAuthenticators = getOAuth2AuthenticatorDescriptions()

  // Filtrer pour retourner seulement la version publique (full = false)
  const publicAuthenticators = filterValues(allAuthenticators, false)

  logD(mod, fun, `Returning ${publicAuthenticators.length} OAuth2 authenticator(s) to frontend`)

  return reply.status(200).json(publicAuthenticators)
}

export async function getOAuth2AuthenticatorIcon(req, reply) {
  const fun = 'getOAuth2AuthenticatorIcon'

  const { authenticatorName } = req.params

  logD(mod, fun, `Fetching OAuth2 authenticator icon for: ${authenticatorName}`)

  const documentContent = await getOAuth2AuthenticatorDescriptionIcon(authenticatorName)

  if (!documentContent) {
    logE(mod, fun, `Icon not found for authenticator: ${authenticatorName}`)
    return reply.status(404).json({ error: `Icon not found for authenticator: ${authenticatorName}` })
  }

  // Retourner le fichier binaire avec les bons headers
  reply.set('Content-Type', documentContent.contentType)
  reply.set('Content-Length', documentContent.fileSize)
  reply.set('Content-Disposition', `inline; filename="${documentContent.fileName}"`)
  reply.set('Cache-Control', 'public, max-age=86400')

  return reply.status(200).send(documentContent.fileBuffer)
}

export async function authenticateThroughAuthenticator(req, reply) {
  const fun = 'authenticateThroughAuthenticator'

  const { authenticatorName } = req.params
  const { action } = req.query

  logD(mod, fun, `OAuth2 auth request for authenticator '${authenticatorName}', action='${action}'`)

  // Java-like behavior: explicit login action triggers redirect, otherwise fallback unauthorized response.
  if (`${action}`.toLowerCase() !== OAUTH2_ACTION_LOGIN) {
    throw new UnauthorizedError(
      `Authentication is required. Use '?${OAUTH2_ACTION_QUERY_KEY}=${OAUTH2_ACTION_LOGIN}' to start OAuth2 flow for '${authenticatorName}'.`,
      mod,
      fun
    )
  }

  const redirectUrl = await authenticateThroughAuthenticatorByName(authenticatorName)
  return reply.redirect(302, redirectUrl)
}

/**
 * GET /oauth2/login/code/
 * Callback OAuth2 appelé par le fournisseur d'identité après authentification.
 */
export async function handleOAuth2Callback(req, reply) {
  const fun = 'handleOAuth2Callback'
  const { code, state, error, error_description: errorDescription } = req.query

  if (error) {
    logE(mod, fun, `OAuth2 provider callback error='${error}' description='${errorDescription || ''}'`)
    throw new UnauthorizedError(`OAuth2 callback failed: ${error}`, mod, fun)
  }

  if (!code) {
    throw new BadRequestError('Missing OAuth2 callback parameter: code', mod, fun)
  }

  if (!state) {
    throw new BadRequestError('Missing OAuth2 callback parameter: state', mod, fun)
  }

  try {
    const callbackResult = await processOAuth2Callback({ code: `${code}`, state: `${state}`, req })
    logD(mod, fun, `OAuth2 callback processed for provider='${callbackResult.provider}'`)

    return await completeOAuth2ManagerLogin({ req, reply, callbackResult })
  } catch (callbackError) {
    if (callbackError instanceof BadRequestError || callbackError instanceof UnauthorizedError) {
      throw callbackError
    }

    throw new RudiError(
      'Failed to finalize OAuth2 callback login',
      502,
      'Bad Gateway',
      callbackError?.message,
      mod,
      fun
    )
  }
}

export async function validateOAuth2Token(req, reply) {
  const token = extractValidateTokenInput(req)

  if (!token) {
    return reply.status(400).json({
      valid: false,
      provider: null,
      claims: null,
      cause: 'TOKEN_MISSING_OR_MALFORMED',
    })
  }
  const validationResult = await validateOAuth2ExternalToken(token)
  if (validationResult.valid) return reply.status(200).json(validationResult)

  if (validationResult.cause === 'TOKEN_INVALID') {
    return reply.status(401).json(validationResult)
  }

  if (validationResult.cause === 'TOKEN_VALIDATION_UNAVAILABLE') {
    return reply.status(503).json(validationResult)
  }

  return reply.status(503).json({
    valid: false,
    provider: null,
    claims: null,
    cause: 'TOKEN_VALIDATION_UNAVAILABLE',
  })
}

export async function refreshToken(req, reply) {
  const fun = 'refreshToken'
  try {
    let xToken = extractCookieFromReq(req, REFRESH_TOKEN_NAME)
    if (!xToken) {
      logE(mod, fun, 'Refresh token not found in request cookies')
      return reply.status(401).json({ success: false, message: 'Refresh token not found' })
    }
    let tokens = await refreshAnyToken(req, xToken)

    return reply
      .cookie(PM_FRONT_TOKEN_NAME, tokens.pmFrontToken, getFrontCookieOpts(tokens.exp), { override: true })
      .cookie(CONSOLE_TOKEN_NAME, tokens.consoleToken, getFrontCookieOpts(tokens.exp), { override: true })
      .cookie(REFRESH_TOKEN_NAME, tokens.xToken, getFrontCookieOpts(tokens.refreshTokenExpiration), {
        override: true,
      })
      .json({ success: true, message: 'Tokens refreshed successfully' })
  } catch (err) {
    logE(mod, fun, `Failed to refresh token: ${err?.message}`)
    if (err instanceof UnauthorizedError) {
      return reply.status(401).json({ success: false, message: err.message })
    }
    return reply.status(500).json({ success: false, message: 'Internal Server Error' })
  }
}
