import { logW } from '../utils/logger.js'

const mod = 'callApiSimple'

// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import axios from 'axios'

// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------
import {
  CATALOG,
  getCatalogAdminPath,
  getCatalogAdminUrl as getCatalogAdminApiUrl,
  getCatalogUrlAndParams,
  getHostDomain,
  getPublicBack,
  getPublicFront,
  getPublicManager,
  isNativeAuthEnabled,
} from '../config/config.js'

import { getTags } from '../config/backOptions.js'

import { BadRequestError, NotFoundError } from '../utils/errors.js'
import { getCatalogHeaders } from '../utils/secu.js'
import { isUUID } from '../utils/utils.js'
import { handleError, treatAxiosError } from './errorHandler.js'
import {
  getStoragePublicUrl,
  ORGANIZATION_IMAGE_MAX_SIZE,
  ORGANIZATION_IMAGE_TYPES,
  syncOrganizationLogo,
} from './mediaController.js'
import { cleanErrMsg } from '../utils/utils.js'

let cache = {}
// Helper functions

/**
 * This function makes a call to RUDI node Catalog module
 * It surrounds the API call with a local cache retrieval and also can be use either in a request
 * context (if req/reply are fulfilled, it will directly reply), or as a secondary function the
 * result of which one would wish to further process.
 *
 * This should be used preferably for persistant data, such as server URLs, not resources list
 * (or you'll need to invalidate the cache when a PUT occurred)
 * @param {*} url The external (relative) URL you wish to call on RUDI node Catalog server
 * @param {*} req Original request
 * @param {*} reply Original reply object, that will be used to return a result if it's provided
 * @returns
 */
const callCatalog = async (url, req, reply) => {
  const fun = 'callCatalog'
  try {
    // altered to consider query parameters changing
    let checkUrl = req?.url ? req.url : url
    if (cache[checkUrl]) return reply ? reply.status(200).send(cache[checkUrl]) : cache[checkUrl]
    const res = await axios.get(getCatalogUrlAndParams(url, req), getCatalogHeaders())
    const data = res.data
    cache[url] = data
    return reply ? reply.status(200).send(data) : data
  } catch (err) {
    // log.w(mod, fun, cleanErrMsg(err))
    // if (reply) reply.status(err.statusCode).send(err.message)
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

export const testPortalConnection = async (req, reply) => {
  const fun = 'testPortalConnection'
  try {
    const res = await Promise.all([
      axios.get(getCatalogUrlAndParams(getCatalogAdminPath('portal/token'), req), getCatalogHeaders()),
      getPortalUrl(),
    ])
    const catalogRes = res[0]?.data
    const portalUrl = res[1]
    const portalJwt = catalogRes?.access_token
    if (!!portalJwt) {
      return reply.status(200).send({ status: 'Connected', portalUrl })
    }
    return reply.status(200).send({ status: 'Not connected', portalUrl })
  } catch (err) {
    // treatAxiosError(err, CATALOG, req, reply)
    const error = err.response?.data
    return reply.status(500).send({ status: 'Not connected', portalUrl: await getPortalUrl(), error })
  }
}

// Controllers
export const getCatalogVersion = (req, reply) => callCatalog(getCatalogAdminPath('version'), req, reply)

export function getEnum(req, reply) {
  const lang = req.params?.lang ?? req.query?.lang ?? 'fr'
  return callCatalog(getCatalogAdminPath(`enum?lang=${lang}`), req, reply)
}

export const getLicences = (req, reply) => callCatalog(getCatalogAdminPath('licences'), req, reply)

const getThemes = (req, reply) => {
  const lang = req?.params?.lang ?? req?.query?.lang ?? 'fr'
  return callCatalog(getCatalogAdminPath('enum/themes', lang), req, reply)
}

export const getThemeByLang = (req, reply) => getThemes(req, reply)
export const getCatalogPublicUrl = () => callCatalog(getCatalogAdminPath('check/node/url'))
export const getPortalUrl = () => callCatalog(getCatalogAdminPath('check/portal/url'))
export const getPortalOrganizationCatalogFromId = (req, reply) => {
  const id = req?.params?.id
  if (!!id) {
    try {
      return callCatalog(getCatalogAdminPath('/portal/organizations', id), req, reply)
    } catch (err) {
      return treatAxiosError(err, CATALOG, req, reply)
    }
  }
}
export const searchPortalOrganizationsCatalog = (req, reply) => {
  try {
    return callCatalog(getCatalogAdminPath('/portal/organizations'), req, reply)
  } catch (err) {
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

const callCatalogAction = async (path, req, reply) => {
  try {
    const res = await axios.get(getCatalogUrlAndParams(path), getCatalogHeaders())
    return reply.status(200).send(res.data ?? {})
  } catch (err) {
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

const portalOrganizationAction = (action) => (req, reply) => {
  const id = req?.params?.id
  if (!id || !isUUID(id)) throw new BadRequestError(`Not a valid UUID: '${id}'`)
  return callCatalogAction(getCatalogAdminPath('/portal/organizations', id, action), req, reply)
}

export const attachCatalogOrganization = portalOrganizationAction('attach')

export const detachCatalogOrganization = portalOrganizationAction('detach')

export const linkedProducerHasTask = (req, reply) => {
  const id = req?.params?.id
  if (!!id) {
    try {
      callCatalog(getCatalogAdminPath('/portal/has_task/organizations', id), req, reply)
    } catch (err) {
      return treatAxiosError(err, CATALOG, req, reply)
    }
  }
}

export async function getInitData(req, reply) {
  try {
    const data = await Promise.all([getThemes(req), getCatalogPublicUrl(), getStoragePublicUrl(), getPortalUrl()])
    // console.log(data)

    const tags = getTags()
    const initData = {
      appTag: tags?.tag,
      gitHash: tags?.hash,
      catalogPubUrl: data[1],
      storagePubUrl: data[2],
      frontPath: getPublicFront(),
      backPath: getPublicBack(),
      managerPath: getPublicManager(),
      hostUrl: getHostDomain(),
      portalConnected: typeof data[3] === 'string' && data[3].startsWith('http'),
      themeLabels: data[0],
      isNativeAuthEnabled: isNativeAuthEnabled(),
      organizationImage: {
        types: ORGANIZATION_IMAGE_TYPES,
        maxSize: ORGANIZATION_IMAGE_MAX_SIZE,
      },
    }
    return reply ? reply.status(200).json(initData) : initData
  } catch (e) {
    // log.e(mod, 'getInitData', cleanErrMsg(e))
    if (reply) handleError(req, reply, e, 500, 'getInitData', 'init_data')
    else throw new Error(`Couldn't get init data: ${e.message}`)
  }
}

export async function getOrganizationsForMetadata(req, reply) {
  const opType = 'get_org_for_metadata'
  try {
    const opts = {
      params: {
        organization_status: 'VALIDATED',
        linked_producer_status: 'VALIDATED',
      },
      ...getCatalogHeaders(),
    }
    const res = await axios.get(getCatalogAdminApiUrl('organizations', 'metadata'), opts)
    return reply.status(200).json(res.data)
  } catch (err) {
    logW(mod, opType, cleanErrMsg(err))
    logW(mod, opType, err)
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

export const getPortalOrg = (req, reply) => {
  const id = req?.params?.id
  if (id && !isUUID(id)) throw new BadRequestError(`Not a valid UUID: '${id}'`)

  const act = req?.params?.act
  if (act && !id) throw new NotFoundError(`Incorrect route: ${req.url}`)

  try {
    return callCatalog(getCatalogAdminPath('/portal/organizations', id, act), req, reply)
  } catch (err) {
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

export const refreshPortalOrg = async (req, reply) => {
  const id = req?.params?.id
  if (!isUUID(id)) throw new BadRequestError(`Not a valid UUID: '${id}'`)

  let organization
  try {
    const res = await axios.get(getCatalogAdminApiUrl('portal', 'organizations', id), getCatalogHeaders())
    organization = res.data
  } catch (err) {
    return treatAxiosError(err, CATALOG, req, reply)
  }
  if (organization && typeof organization === 'object')
    organization = (await syncOrganizationLogo(req, id)) ?? organization
  return reply.status(200).send(organization)
}

export const syncPortalOrgLogos = async (req, reply) => {
  let ids
  try {
    const res = await axios.get(getCatalogAdminApiUrl('portal', 'organizations', 'logos'), getCatalogHeaders())
    ids = Array.isArray(res.data) ? res.data.filter((id) => isUUID(id)) : []
  } catch (err) {
    return treatAxiosError(err, CATALOG, req, reply)
  }

  const organizations = await Promise.all(ids.map((id) => syncOrganizationLogo(req, id)))
  return reply.status(200).send(organizations.filter(Boolean))
}
