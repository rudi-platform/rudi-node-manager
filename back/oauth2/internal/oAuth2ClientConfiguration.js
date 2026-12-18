import * as openidClient from 'openid-client'
import { areInsecureRequestsAllowed, getBackendListeningPort, getPublicBack } from '../../config/config.js'
import { getOptBackPath } from '../../config/backOptions.js'
import { pathJoin } from '../../utils/utils.js'
import { BadRequestError } from '../../utils/errors.js'

const mod = 'oAuth2ClientConfiguration'
const TOKEN_PARAMETER_NAME = 'token'

function resolveServerTemplate(value, serverUrl, parameters = {}) {
  if (!value) return value
  // Avoid '//' in the resolved URLs when serverUrl ends with a slash
  const baseUrl = `${serverUrl ?? ''}`.replace(/\/+$/, '')
  let result = `${value}`.replaceAll('${serverUrl}', baseUrl)
  Object.entries(parameters).forEach(([key, val]) => {
    result = result.replaceAll(`\${${key}}`, `${val}`)
  })
  return result
}

export function normalizeScope(scope) {
  if (!scope) return 'openid profile email'
  return `${scope}`
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .join(' ')
}

export function buildCurrentRequestUrl(req) {
  const forwardedProto = req.headers['x-forwarded-proto']
  const proto = `${forwardedProto || req.protocol || 'http'}`.split(',')[0].trim()
  const host = req.get?.('host') || req.headers?.host
  if (!host) {
    throw new BadRequestError('Unable to resolve callback host for OAuth2 processing', mod, 'buildCurrentRequestUrl')
  }
  return new URL(`${proto}://${host}${req.originalUrl || req.url}`)
}

function resolveClientAuthenticationMethod(authenticator) {
  const method = `${authenticator?.clientAuthenticationMethod || ''}`.trim()
  switch (method) {
    case 'client_secret_basic':
      return openidClient.ClientSecretBasic(authenticator?.clientSecret)
    case 'client_secret_post':
      return openidClient.ClientSecretPost(authenticator?.clientSecret)
    case 'none':
      return openidClient.None()
    default:
      return undefined
  }
}

export function buildOAuth2ServerMetadata(authenticator) {
  const provider = authenticator?.provider || {}
  const serverUrl = authenticator?.serverUrl

  const issuer =
    resolveServerTemplate(provider.issuerUri, serverUrl) ||
    serverUrl ||
    resolveServerTemplate(provider.authorizationUri, serverUrl)

  const authorizationEndpoint = resolveServerTemplate(provider.authorizationUri, serverUrl)
  const tokenEndpoint = resolveServerTemplate(provider.tokenUri, serverUrl)

  const userinfoEndpoint = resolveServerTemplate(provider.userInfoUri, serverUrl)
  const jwksUri = resolveServerTemplate(provider.jwkSetUri, serverUrl)

  const metadata = {
    issuer,
    authorization_endpoint: authorizationEndpoint,
    token_endpoint: tokenEndpoint,
    userinfo_endpoint: userinfoEndpoint,
    jwks_uri: jwksUri,
  }

  return Object.fromEntries(Object.entries(metadata).filter(([, value]) => value !== undefined && value !== null))
}

function buildOAuth2ClientMetadata(authenticator) {
  const metadata = {}
  if (authenticator?.clientSecret) {
    metadata.client_secret = authenticator.clientSecret
  }
  if (authenticator?.clientAuthenticationMethod) {
    metadata.token_endpoint_auth_method = authenticator.clientAuthenticationMethod
  }
  return metadata
}

/**
 * Public base URL of the Manager, as seen by the browser (CLI option --url / MANAGER_PUBLIC_URL).
 * Falls back to the local listening port, for development only.
 */
function getManagerPublicBaseUrl() {
  return getOptBackPath() || `http://localhost:${getBackendListeningPort()}`
}

function applyManagerPrefixesToRedirectUrl(redirectUrl) {
  const fun = 'applyManagerPrefixesToRedirectUrl'
  if (!redirectUrl) return redirectUrl

  let parsedUrl
  try {
    // An absolute redirectUrl is used as is (its host and port are authoritative),
    // a relative one (e.g. '/login/oauth2/code/') is resolved against the Manager public URL
    parsedUrl = new URL(redirectUrl, getManagerPublicBaseUrl())
  } catch {
    throw new BadRequestError(`Invalid OAuth2 redirectUrl: ${redirectUrl}`, mod, fun)
  }

  const managerPrefixes = pathJoin('/', getPublicBack())
  const currentPath = pathJoin('/', parsedUrl.pathname || '/')

  // Keep prefixing idempotent.
  if (currentPath === managerPrefixes || currentPath.startsWith(`${managerPrefixes}/`)) {
    return parsedUrl.toString()
  }

  parsedUrl.pathname = pathJoin(managerPrefixes, currentPath)
  return parsedUrl.toString()
}

export async function createOAuth2ClientConfiguration(authenticator) {
  const srcFun = 'createOAuth2ClientConfiguration'
  const redirectUri = applyManagerPrefixesToRedirectUrl(
    resolveServerTemplate(authenticator?.redirectUrl, authenticator?.serverUrl)
  )

  if (!redirectUri) {
    throw new BadRequestError('Missing OAuth2 redirectUrl', mod, srcFun)
  }
  if (!authenticator?.clientId) {
    throw new BadRequestError('Missing OAuth2 clientId', mod, srcFun)
  }

  const serverMetadata = buildOAuth2ServerMetadata(authenticator)
  const clientMetadata = buildOAuth2ClientMetadata(authenticator)
  const clientAuth = resolveClientAuthenticationMethod(authenticator)

  const serverConfig = new openidClient.Configuration(
    serverMetadata,
    authenticator.clientId,
    clientMetadata,
    clientAuth
  )

  if (areInsecureRequestsAllowed()) {
    openidClient.allowInsecureRequests(serverConfig)
  }

  return { serverConfig, redirectUri }
}

export function extractLogoutUri(authenticator, token) {
  if (!authenticator) {
    return
  }
  let parameters = { [TOKEN_PARAMETER_NAME]: token }
  return resolveServerTemplate(authenticator.provider.logoutUri, authenticator.serverUrl, parameters)
}
