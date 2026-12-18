const mod = 'mediaCtrl'

// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import { extractJwt } from '@aqmo.org/jwt-lib'
import axios from 'axios'
import { randomUUID } from 'node:crypto'
import { pipeline } from 'node:stream'

// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------
import { CATALOG, getCatalogAdminUrl, getStorageDwnlUrl, getStorageUrl, MANAGER, STORAGE } from '../config/config.js'
import { dbGetUserByUsername } from '../database/database.js'
import { NotFoundError, RudiError, UnauthorizedError } from '../utils/errors.js'
import { logD, logE, logW } from '../utils/logger.js'
import {
  createChecksumPassThrough,
  createRsaOaepAesGcmEncryptor,
  CRYPT_SUFFIX,
  getPubKeyCut,
} from '../utils/mediaCrypto.js'
import {
  CONSOLE_TOKEN_NAME,
  extractCookieFromReq,
  getCatalogHeaders,
  getStorageHeaders,
  getTokenFromStorageForUser,
  readJwtBody,
} from '../utils/secu.js'
import { beautify, cleanErrMsg } from '../utils/utils.js'
import { handleError, treatAxiosError } from './errorHandler.js'

// -------------------------------------------------------------------------------------------------
// Functions
// -------------------------------------------------------------------------------------------------
export async function getStoragePublicUrl(req, reply) {
  const fun = 'getStoragePublicUrl'
  try {
    const res = await axios.get(getStorageUrl('url'), getStorageHeaders())
    return reply ? reply.status(200).send(res?.data) : res?.data
  } catch (err) {
    // log.e(mod, fun, `An error occurred while trying to reach Storage module:`, Err)
    treatAxiosError(err, STORAGE, req, reply)
  }
}

async function getStorageTokenForRequest(req) {
  const jwt = extractCookieFromReq(req, CONSOLE_TOKEN_NAME) ?? extractJwt(req)
  if (!jwt) throw new UnauthorizedError('No JWT was found in the request')

  const jwtPayload = readJwtBody(jwt)
  const payloadUser = jwtPayload.user
  if (!payloadUser)
    throw new UnauthorizedError(`JWT body token should contain an identified user: ${beautify(jwtPayload)}`)

  const user = await dbGetUserByUsername(null, payloadUser.username) // NOSONAR
  if (!user) throw new NotFoundError(`User not found: ${payloadUser.username}`)

  return getTokenFromStorageForUser(user)
}

// Controllers
export async function getStorageToken(req, reply, next) {
  const fun = 'getStorageToken'
  try {
    const mediaToken = await getStorageTokenForRequest(req)

    return reply.status(200).send({ token: mediaToken })
  } catch (err) {
    logE(mod, fun, `!! Liaison avec le module “${STORAGE}” incomplète, création de JWT impossible: ` + err)
    if (err.code === 'ECONNREFUSED')
      return reply.status(500).json({
        statusCode: 500,
        message: `“${STORAGE}” module is apparently down, contact the RUDI node admin`,
        error: `Connection from “${MANAGER}” to “${STORAGE}” module failed`,
      })

    reply.status(err.statusCode ?? 500).json(err)
  }
}

export async function getMediaInfoById(req, reply, next) {
  const opType = 'get_media_info_by_id'
  const { id } = req.params
  try {
    const res = await axios.get(getCatalogAdminUrl('media', id), getCatalogHeaders())
    reply.status(200).json(res.data)
  } catch (err) {
    logW(mod, opType, cleanErrMsg(err))
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

// Deprecated ? now use direct access
export function getDownloadById(req, reply, next) {
  const { id } = req.params
  return axios
    .get(getStorageDwnlUrl(id), {
      headers: { 'Media-Access-Method': 'Direct', 'Media-Access-Compression': true },
    })
    .then((resRUDI) => {
      const results = resRUDI.data
      reply.status(200).contentType(resRUDI.headers['Content-Type']).json(results)
    })
    .catch((err) => {
      handleError(req, reply, err, 500, 'get_download', 'media', `media+${id}`)
    })
}

export const ORGANIZATION_IMAGE_TYPES = ['image/jpeg', 'image/png']
export const ORGANIZATION_IMAGE_MAX_SIZE = 10 * 1024 * 1024
const LOGO_VERSION_HEADER = 'x-rudi-logo-version'

const readRequestBody = (req, maxSize) =>
  new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxSize) {
        req.destroy()
        return reject(RudiError.createRudiHttpError(413, `Image too large (max ${maxSize} bytes)`))
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })

const isPortalConnected = async () => {
  const res = await axios.get(getCatalogAdminUrl('check', 'portal', 'url'), getCatalogHeaders())
  return typeof res.data === 'string' && res.data.startsWith('http')
}

export async function uploadOrganizationImage(req, reply) {
  const fun = 'uploadOrganizationImage'
  try {
    // The organization image is only stored on the Portal: no need to go further without one
    let portalConnected
    try {
      portalConnected = await isPortalConnected()
    } catch (err) {
      logE(mod, fun, cleanErrMsg(err.response?.data ?? err))
      return treatAxiosError(err, CATALOG, req, reply)
    }
    if (!portalConnected)
      return reply.status(400).json({
        statusCode: 400,
        message: `No portal connected to this node: an organization image can only be stored on the Portal`,
      })

    const fileType = req.headers['content-type']
    if (!ORGANIZATION_IMAGE_TYPES.includes(fileType))
      return reply.status(400).json({
        statusCode: 400,
        message: `Image type not accepted: ${fileType} (accepted: ${ORGANIZATION_IMAGE_TYPES.join(', ')})`,
      })

    const fileSize = Number(req.headers['content-length'])
    if (!fileSize) return reply.status(400).json({ statusCode: 400, message: 'Empty image' })
    if (fileSize > ORGANIZATION_IMAGE_MAX_SIZE)
      return reply
        .status(413)
        .json({ statusCode: 413, message: `Image too large (max ${ORGANIZATION_IMAGE_MAX_SIZE} bytes)` })

    const imageContent = await readRequestBody(req, ORGANIZATION_IMAGE_MAX_SIZE)
    const encodedFileName = req.headers['x-file-name']

    // The Portal needs the image as an attachment uploaded with the Node's Portal token (held by
    // Catalog): the UUID returned by the Portal is the one to send in 'organization_image'
    let mediaId
    try {
      const portalRes = await axios.post(getCatalogAdminUrl('portal', 'attachments'), imageContent, {
        ...getCatalogHeaders({
          'Content-Type': fileType,
          ...(encodedFileName ? { 'X-File-Name': encodedFileName } : {}),
        }),
        maxBodyLength: ORGANIZATION_IMAGE_MAX_SIZE,
      })
      mediaId = portalRes.data?.attachment_id
      if (!mediaId) throw RudiError.createRudiHttpError(502, `No attachment UUID returned: ${beautify(portalRes.data)}`)
    } catch (err) {
      logE(mod, fun, cleanErrMsg(err.response?.data ?? err))
      return treatAxiosError(err, CATALOG, req, reply)
    }

    // A local copy is stored in Storage with the same UUID, so that the Node can display the image
    const fileName = decodeURIComponent(encodedFileName ?? mediaId)
    await storeOrganizationImage(req, mediaId, fileName, fileType, imageContent)
    return reply.status(200).json({ media_id: mediaId })
  } catch (err) {
    logE(mod, fun, cleanErrMsg(err.response?.data ?? err))
    return treatAxiosError(err, STORAGE, req, reply)
  }
}

const storeOrganizationImage = async (req, mediaId, fileName, fileType, imageContent) => {
  const fileMetadata = {
    media_id: mediaId,
    media_type: 'FILE',
    media_name: encodeURIComponent(fileName),
    file_type: fileType,
    file_size: imageContent.length,
  }

  const posted = await axios.post(getStorageUrl('post'), imageContent, {
    headers: {
      Authorization: `Bearer ${await getStorageTokenForRequest(req)}`,
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/octet-stream',
      'Content-Length': imageContent.length,
      file_metadata: JSON.stringify(fileMetadata),
    },
    maxBodyLength: ORGANIZATION_IMAGE_MAX_SIZE,
  })
  const commitInfo = Array.isArray(posted.data) ? posted.data.find((s) => s.status === 'commit_ready') : null
  if (!commitInfo) throw RudiError.createRudiHttpError(502, `Image not staged by ${STORAGE}: ${beautify(posted.data)}`)
  await commitOnStorage(mediaId, commitInfo.commit_uuid, commitInfo.zone_name)
}

const getFileNameFromContentDisposition = (contentDisposition) => {
  const value = `${contentDisposition ?? ''}`
  const encodedName = /filename\*\s*=\s*(?:UTF-8'[^']*')?"?([^";]+)"?/i.exec(value)?.[1]
  if (encodedName)
    try {
      return decodeURIComponent(encodedName.trim())
    } catch {
      return encodedName.trim()
    }
  return /filename\s*=\s*"?([^";]+)"?/i.exec(value)?.[1]?.trim()
}

export async function syncOrganizationLogo(req, organizationId) {
  const fun = 'syncOrganizationLogo'
  const logoUrl = getCatalogAdminUrl('portal', 'organizations', organizationId, 'logo')
  try {
    const logoRes = await axios.get(logoUrl, {
      ...getCatalogHeaders(),
      responseType: 'arraybuffer',
      maxContentLength: ORGANIZATION_IMAGE_MAX_SIZE,
      validateStatus: (status) => [200, 204, 304].includes(status),
    })
    if (logoRes.status === 304) return null

    let mediaId
    if (logoRes.status === 200) {
      const fileType = `${logoRes.headers['content-type'] ?? ''}`.split(';')[0].trim()
      if (!ORGANIZATION_IMAGE_TYPES.includes(fileType)) throw new Error(`Unexpected logo type: ${fileType}`)
      const logo = Buffer.from(logoRes.data ?? '')
      if (logo.length === 0) throw new Error('Empty logo')

      mediaId = randomUUID()
      const fileName = getFileNameFromContentDisposition(logoRes.headers['content-disposition']) || mediaId
      await storeOrganizationImage(req, mediaId, fileName, fileType, logo)
    }

    const res = await axios.put(
      logoUrl,
      { organization_image: mediaId, logo_version: logoRes.headers[LOGO_VERSION_HEADER] },
      getCatalogHeaders()
    )
    logD(mod, fun, `Logo ${mediaId ? 'updated' : 'removed'} for organization '${organizationId}'`)
    return res.data
  } catch (err) {
    const status = err.response?.status ?? err.statusCode
    logW(
      mod,
      fun,
      `Logo not refreshed for organization '${organizationId}': ${status ? `${status} ` : ''}${err.message}`
    )
    return null
  }
}

export async function commitFileOnStorage(req, reply) {
  try {
    const { media_id: mediaId, commit_uuid: commitId, zone_name: zoneName } = req.body
    const res = await commitOnStorage(mediaId, commitId, zoneName)
    reply.send(res)
  } catch (err) {
    return treatAxiosError(err, STORAGE, req, reply)
  }
}

export async function commitFileOnCatalog(req, reply) {
  try {
    const { media_id: mediaId, commit_uuid: commitId } = req.body
    const res = await commitOnCatalog(mediaId, commitId)
    reply.send(res)
  } catch (err) {
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

export async function commitMediaFile(req, reply, next) {
  const fun = 'commitMediaFile'
  const { media_id: mediaId, commit_uuid: commitId, zone_name: zoneName } = req.body

  // Let's commit the media on Storage module
  try {
    await commitOnStorage(mediaId, commitId, zoneName)
  } catch (err) {
    logE(mod, fun, err + ` for media_id ${mediaId}`)
    return treatAxiosError(err, STORAGE, req, reply)
  }
  try {
    const resCatalogCommit = await commitOnCatalog(mediaId, commitId)
    const res = {
      status: 'OK',
      media_id: mediaId,
      commit_id: commitId,
      metadata_list: resCatalogCommit?.metadata_list,
    }
    return reply.status(200).send(res)
  } catch (err) {
    logW(mod, fun, cleanErrMsg(err))
    return treatAxiosError(err, CATALOG, req, reply)
  }
}

const commitOnStorage = async (mediaId, commitId, zoneName) => {
  const fun = 'commitOnStorage'
  try {
    // logD(mod, fun, 'commitUrl:', getStorageUrl('commit'))
    await axios.post(getStorageUrl('commit'), { commit_uuid: commitId, zone_name: zoneName }, getStorageHeaders())
    // logD(mod, fun, 'commit OK for', mediaId)
    return { status: 'OK', place: STORAGE, media_id: mediaId, commit_id: commitId }
  } catch (err) {
    // logE(mod, fun + '.origErr', err)
    if (err.code === 'ECONNREFUSED' || err.code === 'ERR_BAD_RESPONSE') {
      throw RudiError.createRudiHttpError(
        503,
        `La connection de “${MANAGER}” vers le module “${STORAGE}” a échoué: “${STORAGE}” semble injoignable, contactez l‘admin du noeud RUDI`
      )
    }

    const errMsg = `ERR ${err.response?.status ?? ''} Storage commit: ${beautify(err.response?.data) || err.response?.statusText || err}`
    logE(mod, fun, errMsg)
    // const e = { statusCode: err.response?.status, place: STORAGE, message: err.response?.data?.msg }
    // logE(mod, fun + '.test', e)

    throw RudiError.createRudiHttpError(err.response?.status, err.response?.data?.msg)
  }
}

const commitOnCatalog = async (mediaId, commitId) => {
  const fun = 'commitOnCatalog'
  try {
    logD(mod, fun, getCatalogAdminUrl('media', mediaId, 'commit'))
    const res = await axios.post(
      getCatalogAdminUrl('media', mediaId, 'commit'),
      { commit_id: commitId },
      getCatalogHeaders()
    )
    const commitInfo = res.data
    logD(mod, fun, `T commit API OK:`, beautify(commitInfo))
    return { place: CATALOG, ...commitInfo }
  } catch (err) {
    logE(
      fun,
      `T ERR ${err.response?.status ?? err.statusCode ?? ''} Api commit:`,
      err.response?.data ?? err.response?.statusText ?? err.response
    )
    throw err
  }
}

// -------------------------------------------------------------------------------------------------
// Metadata media file upload
// -------------------------------------------------------------------------------------------------
/** Keys of the media connector parameters that describe the encryption of the file */
const PARAM_ENCRYPTED = 'encrypted'
const PARAM_PUB_KEY_CUT = 'pub_key_cut'
const PARAM_PUB_KEY_NAME = 'pub_key_name'
const PARAM_ORIGINAL_MIME_TYPE = 'original_mime_type'
const PARAM_ENCRYPTED_MIME_TYPE = 'encrypted_mime_type'
const ENCRYPTION_PARAMS = [
  PARAM_ENCRYPTED,
  PARAM_PUB_KEY_CUT,
  PARAM_PUB_KEY_NAME,
  PARAM_ORIGINAL_MIME_TYPE,
  PARAM_ENCRYPTED_MIME_TYPE,
]

/**
 * Remove the '+crypt' suffix of a file name or of a MIME type, so that a file can be uploaded
 * again (e.g. after a failed commit) without stacking the suffixes.
 * @param {string} value a file name or a MIME type
 * @returns {string} the value without the encryption suffix
 */
const removeCryptSuffix = (value) =>
  `${value ?? ''}`.endsWith(CRYPT_SUFFIX) ? `${value}`.slice(0, -CRYPT_SUFFIX.length) : `${value ?? ''}`

/**
 * Read the statuses sent back by Storage when a file is posted.
 * Storage streams a JSON array of statuses and sends its HTTP headers before the file is
 * processed: an error may then come with a 200 HTTP status, as the last element of the array.
 * @param {*} data the body of the Storage response
 * @returns {object[]} the list of statuses
 */
const readStorageStatuses = (data) => {
  if (Array.isArray(data)) return data
  try {
    const statuses = JSON.parse(data)
    if (Array.isArray(statuses)) return statuses
  } catch {
    // The error message inserted as is by Storage may break the JSON syntax
  }
  return [{ status: 'error', msg: `${data}` }]
}

/**
 * Build the connector parameters of an uploaded media: the previous encryption parameters are
 * replaced by the ones of the new file (same parameters as the ones set by the legacy console).
 * @param {object[]} connectorParams the current connector parameters of the media
 * @param {object} encryption the encryption information, undefined if the file is not encrypted
 * @param {string} encryption.pubKeyName the name of the public key
 * @param {string} encryption.pubKeyPem the PEM of the public key
 * @param {string} encryption.originalType the MIME type of the original file
 * @param {string} encryption.encryptedType the MIME type of the encrypted file
 * @returns {object[]} the updated connector parameters, undefined if there are none
 */
const getUploadedMediaConnectorParams = (connectorParams, encryption) => {
  const params = (connectorParams ?? []).filter((param) => !ENCRYPTION_PARAMS.includes(param?.key))
  if (encryption)
    params.push(
      { key: PARAM_ENCRYPTED, value: true, type: 'BOOLEAN' },
      { key: PARAM_PUB_KEY_CUT, value: getPubKeyCut(encryption.pubKeyPem), type: 'STRING' },
      { key: PARAM_PUB_KEY_NAME, value: encryption.pubKeyName, type: 'STRING' },
      { key: PARAM_ORIGINAL_MIME_TYPE, value: encryption.originalType, type: 'STRING' },
      { key: PARAM_ENCRYPTED_MIME_TYPE, value: encryption.encryptedType, type: 'STRING' }
    )
  return params.length ? params : undefined
}

/**
 * Stop forwarding the request body (e.g. when Storage rejected the file) and drain the rest of
 * it, so that the client gets the error reply instead of a broken connection.
 * @param {object} req the incoming request
 * @param {object} stream the stream the request body was piped to
 */
const drainRequest = (req, stream) => {
  req.unpipe(stream)
  req.resume()
}

/**
 * Tag an error with the RUDI module that raised it, so that the reply names the right module.
 * @param {Error} err the error
 * @param {string} rudiModule the RUDI module that raised the error
 * @returns {Error} the tagged error
 */
const fromModule = (err, rudiModule) => {
  if (!err.rudiModule) err.rudiModule = rudiModule
  return err
}

/**
 * Check that the file is sent as a raw stream with a known length.
 * @param {object} req the incoming request
 * @returns {object} the error to send back ({ statusCode, message }), undefined if the request is valid
 */
const checkUploadRequest = (req) => {
  // A JSON body would be parsed (and consumed) by express.json()
  if (!req.is('application/octet-stream'))
    return { statusCode: 415, message: `The file should be sent as 'application/octet-stream'` }
  const contentLength = req.headers['content-length']
  if (contentLength === undefined) return { statusCode: 411, message: `The 'Content-Length' header is required` }
  if (!Number(contentLength)) return { statusCode: 400, message: 'Empty file' }
  return undefined
}

/**
 * Get from the Catalog the media to upload and, if needed, the public key to encrypt its file.
 * @param {string} mediaId the id of the media
 * @param {string} pubKeyName the name of the public key, undefined if the file is not encrypted
 * @returns {Promise<object>} { media, pubKeyPem }
 */
const getMediaToUpload = async (mediaId, pubKeyName) => {
  let media, pubKeyPem
  try {
    media = (await axios.get(getCatalogAdminUrl('media', mediaId), getCatalogHeaders())).data
    if (pubKeyName) {
      const pubKeyUrl = getCatalogAdminUrl('pub_keys', encodeURIComponent(pubKeyName))
      pubKeyPem = (await axios.get(pubKeyUrl, getCatalogHeaders())).data?.pem
    }
  } catch (err) {
    throw fromModule(err, CATALOG)
  }
  if (media?.media_type !== 'FILE')
    throw fromModule(RudiError.createRudiHttpError(400, `Media '${mediaId}' is not a FILE media`), MANAGER)
  if (pubKeyName && !pubKeyPem)
    throw fromModule(RudiError.createRudiHttpError(400, `No PEM found for the public key '${pubKeyName}'`), MANAGER)
  return { media, pubKeyPem }
}

/**
 * Describe the file as it will be stored: encrypted files get the '+crypt' suffix on their name
 * and MIME type, and are bigger than the original ones.
 * @param {object} media the media from the Catalog
 * @param {number} fileSize the size of the original file
 * @param {string} pubKeyName the name of the public key, undefined if the file is not encrypted
 * @param {string} pubKeyPem the PEM of the public key, undefined if the file is not encrypted
 * @returns {object} { name, type, size, encryptor, encryption }
 */
const getStoredFile = (media, fileSize, pubKeyName, pubKeyPem) => {
  // The original values are used: the media may already describe a previously encrypted file
  const originalType = removeCryptSuffix(media.file_type) || 'application/octet-stream'
  const originalName = removeCryptSuffix(media.media_name) || media.media_id
  if (!pubKeyPem) return { name: originalName, type: originalType, size: fileSize }

  try {
    const type = `${originalType}${CRYPT_SUFFIX}`
    const encryptor = createRsaOaepAesGcmEncryptor(pubKeyPem)
    return {
      name: `${originalName}${CRYPT_SUFFIX}`,
      type,
      size: encryptor.getEncryptedSize(fileSize),
      encryptor,
      encryption: { pubKeyName, pubKeyPem, originalType, encryptedType: type },
    }
  } catch (err) {
    const message = `The public key '${pubKeyName}' cannot be used to encrypt the file: ${err.message}`
    throw fromModule(RudiError.createRudiHttpError(400, message), MANAGER)
  }
}

/**
 * Stream the request body to Storage: request body -> [encryption] -> checksum -> Storage.
 * The file is never fully loaded in the Manager memory.
 * @param {object} req the incoming request, whose body is the file
 * @param {string} mediaId the id of the media
 * @param {object} storedFile the description of the stored file (see getStoredFile)
 * @returns {Promise<object>} { checksum, commitInfo }, commitInfo being undefined if Storage
 * directly stored the file (nothing to commit)
 */
const streamFileToStorage = async (req, mediaId, storedFile) => {
  let storageToken
  try {
    storageToken = await getStorageTokenForRequest(req)
  } catch (err) {
    throw fromModule(err, STORAGE)
  }

  const checksumStream = createChecksumPassThrough()
  const firstStream = storedFile.encryptor ?? checksumStream
  let streamError
  if (storedFile.encryptor)
    pipeline(storedFile.encryptor, checksumStream, (err) => {
      if (err) streamError = err
    })
  // Closing the upload to Storage if the client stops sending the file
  const abortUpload = (err) => {
    if (req.complete) return
    streamError = err ?? new Error('Request aborted by the client')
    firstStream.destroy(streamError)
  }
  req.on('error', abortUpload)
  req.on('close', () => abortUpload())
  req.pipe(firstStream)

  let storageStatuses
  try {
    const storageRes = await axios.post(getStorageUrl('post'), checksumStream, {
      headers: {
        Authorization: `Bearer ${storageToken}`,
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/octet-stream',
        'Content-Length': storedFile.size,
        file_metadata: JSON.stringify({
          media_id: mediaId,
          media_type: 'FILE',
          media_name: encodeURI(storedFile.name),
          file_type: storedFile.type,
          file_size: storedFile.size,
        }),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    })
    storageStatuses = readStorageStatuses(storageRes.data)
  } catch (err) {
    drainRequest(req, firstStream)
    if (!streamError) throw fromModule(err, STORAGE)
    const message = `File upload interrupted: ${cleanErrMsg(streamError)}`
    throw fromModule(RudiError.createRudiHttpError(400, message), MANAGER)
  }

  const lastStatus = storageStatuses.at(-1)
  if (lastStatus?.status !== 'OK') {
    const message = `File not stored by “${STORAGE}”: ${lastStatus?.msg ?? beautify(storageStatuses)}`
    throw fromModule(RudiError.createRudiHttpError(500, message), STORAGE)
  }
  const checksum = checksumStream.getChecksum()
  if (!checksum || checksumStream.getSize() !== storedFile.size) {
    const message = `File only partially sent: ${checksumStream.getSize()}/${storedFile.size} bytes`
    throw fromModule(RudiError.createRudiHttpError(500, message), MANAGER)
  }
  return { checksum, commitInfo: storageStatuses.find((s) => s.status === 'commit_ready') }
}

/**
 * Update the media in the Catalog with the description of the stored file.
 * @param {object} media the media from the Catalog
 * @param {object} storedFile the description of the stored file (see getStoredFile)
 * @param {object} checksum the checksum of the stored file ({ algo, hash })
 */
const updateUploadedMedia = async (media, storedFile, checksum) => {
  const uploadedMedia = {
    ...media,
    media_name: storedFile.name,
    file_type: storedFile.type,
    file_size: storedFile.size,
    checksum,
    connector: {
      ...media.connector,
      connector_parameters: getUploadedMediaConnectorParams(
        media.connector?.connector_parameters,
        storedFile.encryption
      ),
    },
  }
  try {
    await axios.put(getCatalogAdminUrl('media'), uploadedMedia, getCatalogHeaders())
  } catch (err) {
    throw fromModule(err, CATALOG)
  }
}

/**
 * Upload the file of a FILE media already declared in the Catalog (the metadata has to be saved
 * first), then commit it so that the media becomes 'available' and the metadata can be sent to
 * the Portal. Works the same for a new metadata and for an updated one.
 *
 * The request body is the raw content of the file:
 * - 'Content-Type' must be 'application/octet-stream' (so that the body is not parsed),
 * - 'Content-Length' is required.
 * If the 'pub_key_name' query parameter is set, the file is encrypted with this public key
 * (registered in the Catalog) before being stored, as the legacy console did in the browser.
 *
 * Steps:
 *  1. get the media and, if needed, the public key from the Catalog
 *  2. stream the file (encrypted if needed) to Storage, while computing its checksum
 *  3. update the media in the Catalog (name, type, size, checksum, encryption parameters)
 *  4. commit the file on Storage, then on the Catalog
 * A step is only run if the previous one succeeded: a file that is not committed is eventually
 * purged by Storage, so the upload can simply be run again.
 *
 * => POST /storage/upload/:id[?pub_key_name=<name>]
 * @param {object} req the incoming request
 * @param {object} reply the reply
 * @returns the commit result: { status, media_id, commit_id, metadata_list, file_size, checksum }
 */
export async function uploadMetadataMediaFile(req, reply) {
  const fun = 'uploadMetadataMediaFile'
  const { id: mediaId } = req.params
  const pubKeyName = req.query?.pub_key_name

  const requestError = checkUploadRequest(req)
  if (requestError) return reply.status(requestError.statusCode).json(requestError)

  try {
    // 1. Media and public key
    const { media, pubKeyPem } = await getMediaToUpload(mediaId, pubKeyName)
    const storedFile = getStoredFile(media, Number(req.headers['content-length']), pubKeyName, pubKeyPem)

    // 2. File storage
    const { checksum, commitInfo } = await streamFileToStorage(req, mediaId, storedFile)
    logD(mod, fun, `File stored for media '${mediaId}'${pubKeyPem ? ` (encrypted with '${pubKeyName}')` : ''}`)

    // 3. Media update
    await updateUploadedMedia(media, storedFile, checksum)

    // 4. Commits: no 'commit_ready' status means Storage directly stored the file
    const commitId = commitInfo?.commit_uuid
    if (commitInfo)
      await commitOnStorage(mediaId, commitId, commitInfo.zone_name).catch((err) => {
        throw fromModule(err, STORAGE)
      })
    const resCatalogCommit = await commitOnCatalog(mediaId, commitId).catch((err) => {
      throw fromModule(err, CATALOG)
    })

    return reply.status(200).json({
      status: 'OK',
      media_id: mediaId,
      commit_id: commitId,
      metadata_list: resCatalogCommit?.metadata_list,
      file_size: storedFile.size,
      checksum,
    })
  } catch (err) {
    logE(mod, fun, `Upload failed for media '${mediaId}': ${cleanErrMsg(err.response?.data ?? err)}`)
    return treatAxiosError(err, err.rudiModule ?? STORAGE, req, reply)
  }
}
