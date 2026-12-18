import jwt from 'jsonwebtoken'
import axios from 'axios'
import { createPublicKey } from 'node:crypto'
import { buildOAuth2ServerMetadata } from './internal/oAuth2ClientConfiguration.js'
import { getOAuth2AuthenticatorDescriptions } from './internal/oAuth2AuthenticatorRepository.js'
import { normalizeForComparison, normalizeValidatedClaims } from './internal/oAuth2ClaimUtils.js'
import { logD } from '../utils/logger.js'
import { OAuth2JwksCache } from './internal/oAuth2JwksCache.js'
import { CONSOLE_TOKEN_NAME, extractCookieFromReq, PM_FRONT_TOKEN_NAME } from '../utils/secu.js'

const mod = 'oAuth2AuthenticatorService'
const TOKEN_INVALID = 'TOKEN_INVALID'
const TOKEN_VALIDATION_UNAVAILABLE = 'TOKEN_VALIDATION_UNAVAILABLE'

// -------------------------------------------------------------------------------------------------
// OAuth2 external token validation helpers (used by POST /oauth2/validate-token)
// -------------------------------------------------------------------------------------------------

function toFailedValidation(cause) {
  return {
    valid: false,
    provider: null,
    claims: null,
    cause,
  }
}

function base64UrlToJson(input) {
  // Decode JWT header/payload segments without signature verification.
  return JSON.parse(Buffer.from(`${input}`, 'base64url').toString('utf-8'))
}

function isCompactJwt(token) {
  // Minimal structural check: exactly 3 non-empty JWT segments.
  return typeof token === 'string' && token.split('.').length === 3 && token.split('.').every(Boolean)
}

export function getCandidateAuthenticatorsForIssuer(tokenIssuer) {
  return getOAuth2AuthenticatorDescriptions().filter(
    (authenticator) => normalizeForComparison(authenticator.serverUrl) === tokenIssuer
  )
}

async function fetchJwks(jwksUri) {
  // Load and validate JWKS content used to verify token signatures.
  if (!jwksUri) {
    const error = new Error('Missing OAuth2 jwks_uri')
    error.causeCode = TOKEN_VALIDATION_UNAVAILABLE
    throw error
  }

  try {
    return await fetchJwksKeys(jwksUri)
  } catch (error) {
    if (error?.causeCode) {
      throw error
    }
    const wrapped = new Error('JWKS fetch failed')
    wrapped.causeCode = TOKEN_VALIDATION_UNAVAILABLE
    throw wrapped
  }
}

async function fetchJwksKeys(jwksUri) {
  // Le cache contient soit les clés, soit la promesse de les obtenir
  if (OAuth2JwksCache.has(jwksUri)) {
    return OAuth2JwksCache.get(jwksUri)
  }

  // Cache vide : on lance la requête et on stocke tout de suite la promesse.
  // Les appelants suivants la trouvent dans le cache et attendent la même requête.
  const promise = loadJwksFromIdp(jwksUri)
  OAuth2JwksCache.set(jwksUri, promise)

  // En cas d'échec, on retire la promesse pour ne pas cacher l'erreur
  promise.catch(() => OAuth2JwksCache.delete(jwksUri))

  return promise
}

async function loadJwksFromIdp(jwksUri) {
  const response = await axios.get(jwksUri, { timeout: 5000 })
  const keys = response.data.keys
  if (!Array.isArray(keys) || keys.length === 0) {
    const error = new Error('Invalid JWKS payload')
    error.causeCode = TOKEN_VALIDATION_UNAVAILABLE
    throw error
  }
  return keys
}

function verifyWithJwk(token, key, header, issuer) {
  // Try one JWK; return decoded claims only when cryptographic verification succeeds.
  try {
    const publicKey = createPublicKey({ key: key, format: 'jwk' })
    const normalizedIssuer = normalizeForComparison(issuer)
    return jwt.verify(token, publicKey, {
      algorithms: [header.alg],
      issuer: normalizedIssuer ? [normalizedIssuer, `${normalizedIssuer}/`] : undefined,
    })
  } catch {
    return null
  }
}

async function validateTokenWithAuthenticator(token, header, authenticator) {
  // Per authenticator: resolve issuer/JWKS, pick candidate keys, then verify token.
  const metadata = buildOAuth2ServerMetadata(authenticator)
  const jwks = await fetchJwks(metadata.jwks_uri)

  const keysToTry = header?.kid ? jwks.filter((key) => key?.kid === header.kid) : jwks

  for (const jwk of keysToTry) {
    const verifiedClaims = verifyWithJwk(token, jwk, header, metadata.issuer)
    if (verifiedClaims) {
      return {
        valid: true,
        provider: authenticator.name,
        claims: verifiedClaims,
      }
    }
  }

  return null
}

export function extractValidateTokenInput(req) {
  // Accept bearer token from Authorization header first, then fallback to body.token.
  const authHeader = req.headers?.authorization

  if (authHeader !== undefined) {
    if (typeof authHeader !== 'string') return ''

    const trimmedHeader = authHeader.trim()
    if (!trimmedHeader.toLowerCase().startsWith('bearer ')) return ''

    return trimmedHeader.slice(7).trim()
  }

  return typeof req.body?.token === 'string' ? req.body.token.trim() : ''
}

function getHeaderFromToken(token) {
  let header
  try {
    header = base64UrlToJson(token.split('.')[0])

    // Reject tokens with missing or "none" algorithm in header.
    if (!header?.alg || `${header.alg}`.toLowerCase() === 'none') {
      return null
    }
  } catch {
    return null
  }
  return header
}

function getPayLoadFromToken(token) {
  let payload
  try {
    payload = base64UrlToJson(token.split('.')[1])
  } catch {
    return null
  }
  return payload
}

export async function validateOAuth2ExternalToken(token) {
  const fun = 'validateOAuth2ExternalToken'

  let { header, tokenIssuer } = verifyTokenAndGetPayload(token)

  const candidateAuthenticators = getCandidateAuthenticatorsForIssuer(tokenIssuer)

  // Unknown issuer: do not try other authenticators.
  if (candidateAuthenticators.length === 0) {
    return toFailedValidation(TOKEN_INVALID)
  }

  let hasUnavailableCause = false
  let hasValidationAttempt = false

  // Try each issuer-matched authenticator until one validates the token.
  for (const authenticator of candidateAuthenticators) {
    try {
      const validationResult = await validateTokenWithAuthenticator(token, header, authenticator) // eslint-disable-line no-await-in-loop
      hasValidationAttempt = true
      if (validationResult) {
        return validationResult
      }
    } catch (error) {
      hasUnavailableCause = hasUnavailableCause || error?.causeCode === TOKEN_VALIDATION_UNAVAILABLE
      logD(mod, fun, `OAuth2 token validation unavailable for '${authenticator?.name}'`)
    }
  }

  // If validation could not be attempted because infra/config was unavailable, report 503-like cause.
  if (!hasValidationAttempt && hasUnavailableCause) {
    return toFailedValidation(TOKEN_VALIDATION_UNAVAILABLE)
  }

  return toFailedValidation(TOKEN_INVALID)
}

export function verifyTokenAndGetPayload(token) {
  if (!isCompactJwt(token)) {
    return toFailedValidation(TOKEN_INVALID)
  }

  let header = getHeaderFromToken(token)
  let payload = getPayLoadFromToken(token)
  let tokenIssuer = normalizeForComparison(payload?.iss)
  if (!payload || !header || !tokenIssuer) {
    return toFailedValidation(TOKEN_INVALID)
  }

  return { header, tokenIssuer, payload }
}
