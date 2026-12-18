import { ROLE_READ } from '../../database/scripts/databaseConstants.js'

const DEFAULT_ROLES = [ROLE_READ]

function toStringListValue(value) {
  return `${value}`.trim()
}

/**
 * Normalize claims that can be represented as array/string/scalar (scope, roles, ...).
 */
export function normalizeClaimList(rawValue) {
  if (Array.isArray(rawValue)) {
    return rawValue.map(toStringListValue).filter(Boolean)
  }

  if (rawValue === undefined || rawValue === null) return []

  if (typeof rawValue === 'string') {
    return rawValue
      .split(/[\s,]+/)
      .map((value) => value.trim())
      .filter(Boolean)
  }

  return [toStringListValue(rawValue)].filter(Boolean)
}

/**
 * Resolve the user subject from claims using authenticator configuration first,
 * then fallback to the standard `sub` claim.
 */
export function resolveSubjectFromClaims(claims, authenticator) {
  const userNameAttribute = authenticator.provider.userNameAttribute
  return {
    userNameAttribute,
    subject: claims?.[userNameAttribute] ?? claims?.sub ?? null,
  }
}

/**
 * Extract role identifiers from claims using configured claim attribute.
 */
export function extractRoleIdentifiersFromClaims(claims, authenticator) {
  const roleClaimAttribute = authenticator.provider.userRolesAttribute
  const rawRoles = claims?.[roleClaimAttribute] ?? DEFAULT_ROLES
  return normalizeClaimList(rawRoles)
}

/**
 * Keep issuer comparison stable with/without trailing slash.
 */
export function normalizeForComparison(issuer) {
  if (!issuer || typeof issuer !== 'string') {
    return null
  }

  const trimmed = issuer.trim()
  if (!trimmed) {
    return null
  }

  return trimmed.replace(/\/+$/, '')
}

/**
 * Keep only claims consumed by the manager and normalize list-like values.
 */
export function normalizeValidatedClaims(claims) {
  let normalizedClaims = {
    sub: claims?.sub ?? null,
    iss: claims?.iss ?? null,
    aud: claims?.aud ?? null,
    exp: claims?.exp ?? null,
    iat: claims?.iat ?? null,
    nbf: claims?.nbf ?? null,
    email: claims?.email ?? null,
    scope: normalizeClaimList(claims?.scope),
    roles: normalizeClaimList(claims?.roles),
  }

  return normalizedClaims
}
