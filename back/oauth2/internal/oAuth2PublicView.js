import { getPublicBack } from '../../config/config.js'
import { pathJoin } from '../../utils/utils.js'
import { OAuth2AuthenticatorDescription } from '../model/oAuth2AuthenticatorDescription.js'
import { ViewSettings } from '../model/viewSettings.js'
import { DocumentContent } from '../model/documentContent.js'
import { logE } from '../../utils/logger.js'
import { getOAuth2AuthenticatorDescriptions } from './oAuth2AuthenticatorRepository.js'

const mod = 'oAuth2PublicView'
const AUTHENTICATORS_ICONS_URL = getPublicBack('oauth2', 'authenticators', 'icons')
const RESOURCE_SEPARATOR = '@'
const ICON_RESOURCE_TYPE = 'icon'
const HOVER_ICON_RESOURCE_TYPE = 'hover-icon'

/**
 * Remove sensitive fields from authenticator objects.
 *
 * @param {OAuth2AuthenticatorDescription[]} authenticators list to filter
 * @param {boolean} full return full payload including secrets when true
 * @returns {OAuth2AuthenticatorDescription[]} filtered list
 */
export function filterValues(authenticators, full = false) {
  const fun = 'filterValues'
  if (!Array.isArray(authenticators)) {
    logE(mod, fun, 'Input is not an array')
    return []
  }

  if (full) {
    return authenticators
  }

  return authenticators.map((authenticator) => {
    const viewSettings = {}

    if (authenticator.viewSettings) {
      if (authenticator.viewSettings.isolated !== undefined) {
        viewSettings.isolated = authenticator.viewSettings.isolated
      }

      if (authenticator.viewSettings.cssClass) {
        viewSettings.cssClass = authenticator.viewSettings.cssClass
      }

      if (authenticator.viewSettings.iconUrl) {
        viewSettings.iconUrl = pathJoin(
          AUTHENTICATORS_ICONS_URL,
          authenticator.name + RESOURCE_SEPARATOR + ICON_RESOURCE_TYPE
        )
      }

      if (authenticator.viewSettings.hoverIconUrl) {
        viewSettings.hoverIconUrl = pathJoin(
          AUTHENTICATORS_ICONS_URL,
          authenticator.name + RESOURCE_SEPARATOR + HOVER_ICON_RESOURCE_TYPE
        )
      }

      if (Array.isArray(authenticator.viewSettings.links) && authenticator.viewSettings.links.length > 0) {
        viewSettings.links = [...authenticator.viewSettings.links]
      }
    }

    return new OAuth2AuthenticatorDescription({
      name: authenticator.name,
      label: authenticator.label,
      description: authenticator.description,
      viewSettings: new ViewSettings(viewSettings),
    })
  })
}

/**
 * Resolve icon or hover icon resource for one authenticator.
 *
 * @param {string} authenticatorResourceName either name or name@resourceType
 * @returns {Promise<DocumentContent | null>} icon resource content or null
 */
export async function getOAuth2AuthenticatorDescriptionIcon(authenticatorResourceName) {
  const resourceParts = `${authenticatorResourceName}`.split(RESOURCE_SEPARATOR)
  const authenticatorName = resourceParts[0]
  const resourceType = resourceParts[1] || ICON_RESOURCE_TYPE

  const oAuth2AuthenticatorDescription = getOAuth2AuthenticatorDescriptions().find(
    (authenticator) => authenticator.name === authenticatorName
  )

  if (oAuth2AuthenticatorDescription?.viewSettings) {
    if (
      resourceType.toLowerCase() === HOVER_ICON_RESOURCE_TYPE.toLowerCase() &&
      oAuth2AuthenticatorDescription.viewSettings.hoverIconUrl
    ) {
      return await DocumentContent.fromResource(oAuth2AuthenticatorDescription.viewSettings.hoverIconUrl, false)
    }

    if (
      resourceType.toLowerCase() === ICON_RESOURCE_TYPE.toLowerCase() &&
      oAuth2AuthenticatorDescription.viewSettings.iconUrl
    ) {
      return await DocumentContent.fromResource(oAuth2AuthenticatorDescription.viewSettings.iconUrl, false)
    }
  }

  return null
}
