import { readFileSync } from 'node:fs'
import { getOAuth2AuthenticatorsFile } from '../../config/config.js'
import { OAuth2AuthenticatorDescription } from '../model/oAuth2AuthenticatorDescription.js'
import { logD, logE } from '../../utils/logger.js'
import { BadRequestError } from '../../utils/errors.js'
import { OAuth2Provider } from '../model/oAuth2Provider.js'
import { TokenManagement } from '../model/tokenManagement.js'
import { AuthorizationGrantType } from '../model/authorizationGrantType.js'

const mod = 'oAuth2AuthenticatorRepository'
const SERVER_URL = '${serverUrl}'
const DEFAULT_USERNAME_ATTRIBUTE = 'sub'
const DEFAULT_ROLES_ATTRIBUTE = 'profile'
const DEFAULT_ROLE_CONVERT_EXPRESSION = '^rudi_rm_(.+)$' // Default expression to convert roles if not specified
const DEFAULT_ROLE_REDIRECT_URL = '/login/oauth2/code/'
/**
 * Load OAuth2 authenticators from configured JSON file.
 *
 * @returns {OAuth2AuthenticatorDescription[]} configured OAuth2 authenticators
 */
export function getOAuth2AuthenticatorDescriptions() {
  const fun = 'getOAuth2AuthenticatorDescriptions'

  try {
    const configFilePath = getOAuth2AuthenticatorsFile()
    logD(mod, fun, `Loading authenticators from: ${configFilePath}`)

    const fileContent = readFileSync(configFilePath, 'utf-8')
    const authenticatorsData = JSON.parse(fileContent)

    if (!Array.isArray(authenticatorsData)) {
      throw new BadRequestError(
        `Invalid OAuth2 authenticators configuration: expected an array, got ${typeof authenticatorsData}`,
        mod,
        fun
      )
    }

    const authenticators = authenticatorsData.map((data) => new OAuth2AuthenticatorDescription(data))
    fillDefaultValues(authenticators)
    logD(mod, fun, `Loaded ${authenticators.length} authenticator(s): ${authenticators.map((a) => a.name).join(', ')}`)

    return authenticators
  } catch (error) {
    logE(mod, fun, `Error loading authenticators: ${error.message}`)
    if (error instanceof BadRequestError) {
      throw error
    }
    return []
  }
}

function fillDefaultValues(authenticators) {
  authenticators.forEach((authenticator) => {
    fillAuthenticatorDefaultValues(authenticator)
    fillProviderDefaultValues(authenticator)
  })
}

function fillAuthenticatorDefaultValues(authenticator) {
  authenticator.authorizationGrantType =
    authenticator.authorizationGrantType ?? AuthorizationGrantType.AUTHORIZATION_CODE
  // Relative: resolved against the Manager public URL (not the authorization server URL)
  authenticator.redirectUrl = authenticator.redirectUrl ?? DEFAULT_ROLE_REDIRECT_URL
}

function fillProviderDefaultValues(authenticator) {
  authenticator.provider = authenticator.provider ?? new OAuth2Provider()
  authenticator.provider.tokenManagement =
    authenticator.provider.tokenManagement ?? TokenManagement.IF_POSSIBLE_PROVIDER
  authenticator.provider.authorizationUri = authenticator.provider.authorizationUri ?? `${SERVER_URL}/oauth2/authorize`
  authenticator.provider.tokenUri = authenticator.provider.tokenUri ?? `${SERVER_URL}/oauth2/token`
  authenticator.provider.userInfoUri = authenticator.provider.userInfoUri ?? `${SERVER_URL}/oauth2/userinfo`
  authenticator.provider.jwkSetUri = authenticator.provider.jwkSetUri ?? `${SERVER_URL}/oauth2/jwks`
  authenticator.provider.logoutUri = authenticator.provider.logoutUri ?? `${SERVER_URL}/logout`
  authenticator.provider.userNameAttribute = authenticator.provider.userNameAttribute ?? DEFAULT_USERNAME_ATTRIBUTE
  authenticator.provider.userRolesAttribute = authenticator.provider.userRolesAttribute ?? DEFAULT_ROLES_ATTRIBUTE
  authenticator.provider.roleConvertExpression =
    authenticator.provider.roleConvertExpression ?? DEFAULT_ROLE_CONVERT_EXPRESSION
}

/**
 * Find one authenticator by name.
 *
 * @param {string} authenticatorName authenticator unique name
 * @returns {OAuth2AuthenticatorDescription | undefined} matching authenticator
 */
export function getAuthenticatorByName(authenticatorName) {
  const fun = 'getAuthenticatorByName'
  logD(mod, fun, `Searching for authenticator with name: ${authenticatorName}`)
  return getOAuth2AuthenticatorDescriptions().find((authenticator) => authenticator.name === authenticatorName)
}
