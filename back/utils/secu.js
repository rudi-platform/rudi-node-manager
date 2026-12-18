import {
  getLogoutUrlAndDeleteToken,
  getOAuth2AuthenticatorDescriptions,
  hasOAuth2AuthenticatorsConfigured,
} from '../oauth2/oAuth2AuthenticatorHelper.js'

const mod = 'secu'

// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import { forgeToken, readPrivateKeyFile, readPublicKeyPem, tokenStringToJwtObject } from '@aqmo.org/jwt-lib'
import axios from 'axios'
import { existsSync, readdirSync, readFileSync } from 'fs'
import _jwt from 'jsonwebtoken'
import { v4 as uuid4 } from 'uuid'
const { sign, verify, JsonWebTokenError, TokenExpiredError, NotBeforeError } = _jwt

// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------
import { basename } from 'path'
import { getOptBackDomain, isDevEnv, isProdEnv } from '../config/backOptions.js'
import {
  getConf,
  getDefaultKey,
  getIdForCatalog,
  getIdForStorage,
  getKeyForCatalog,
  getKeyForStorage,
  getManagerJwtIssuer,
  getSshPubDir,
  getStorageUrl,
  MANAGER,
  STORAGE,
} from '../config/config.js'
import { dbGetUserByUsername, dbGetUserRolesByUsername, dbSaveToken } from '../database/database.js'
import { BadRequestError, ForbiddenError, RudiError, UnauthorizedError } from './errors.js'
import { logE, logI, logW } from './logger.js'
import { cleanErrMsg, pathJoin, timeEpochS, toInt } from './utils.js'
import { Token } from '../oauth2/model/token.js'

// -------------------------------------------------------------------------------------------------
// Constants
// -------------------------------------------------------------------------------------------------
const REGEX_JWT = /^[\w-]+\.[\w-]+\.([\w-]+={0,3})$/

const USERNAME_MAXLEN = 60
const USERNAME_REGEX = /^[a-zA-Z][\w @\.\-]{2,58}\w$/
export const USERNAME_RULE =
  "Le nom d'utilisateur doit comporter au minimum 4 lettres, et être composé de lettres, espace, signe moins, point, arobase ou underscore"

const OFFSET_USR_ID = 5000
const DEFAULT_EXP = getConf('auth', 'exp_time_s', 600)

const JWT_ALGORITHM = 'HS256'

export const CONSOLE_TOKEN_NAME = 'consoleToken'
export const PM_FRONT_TOKEN_NAME = 'pmFrontToken'
export const REFRESH_TOKEN_NAME = 'xToken'

export const ERR_401_MSG = 'User not found or incorrect password'

// -------------------------------------------------------------------------------------------------
// Functions
// -------------------------------------------------------------------------------------------------
function isJwtValid(jwt) {
  if (!jwt) return false
  const jwtParts = tokenStringToJwtObject(jwt)
  // logD(mod, 'isJwtValid', 'exp > now:', jwtParts?.payload?.exp > timeEpochS())
  return jwtParts?.payload?.exp > timeEpochS()
}

export function isInvalidUsername(username) {
  const fun = 'isInvalidUsername'
  try {
    if (!username || `${username}`.length > USERNAME_MAXLEN) return true
    const isValid = USERNAME_REGEX.test(username)
    logI(mod, fun, `User "${username}" is valid: ${isValid}`)
    return !isValid
  } catch (err) {
    logW(mod, `${fun}.err`, cleanErrMsg(err))
    throw err
  }
}

export const extractCookieFromReq = (req, cookieName = CONSOLE_TOKEN_NAME) => req?.cookies?.[cookieName]

export function readJwtBody(jwt) {
  if (!jwt) throw new ForbiddenError(`No JWT provided`, mod, 'readJwtBody')
  if (!RegExp(REGEX_JWT).exec(`${jwt}`)) throw new ForbiddenError(`Wrong format for token ${jwt}`)
  return tokenStringToJwtObject(jwt)?.payload
}

// Constants
const SHOULD_SECURE = isProdEnv()

// Helper functions
export const getConsoleCookieOpts = (exp, overwrite) => ({
  secure: SHOULD_SECURE,
  httpOnly: SHOULD_SECURE,
  domain: getOptBackDomain(),
  path: '/', // Ensure the path covers all routes
  sameSite: 'Strict',
  expires: new Date(exp * 1000),
  overwrite,
})

export const getFrontCookieOpts = (exp, overwrite) => ({
  secure: SHOULD_SECURE,
  httpOnly: false,
  domain: getOptBackDomain(),
  path: '/', // Ensure the path covers all routes
  sameSite: 'Strict',
  expires: new Date(exp * 1000),
  overwrite,
})

const JWT_SECRET = isDevEnv() ? '40811b16-5d91-44dc-95c8-d6c18bd25122' : `${uuid4()}${uuid4()}`
export const jwtSecretKey = () => JWT_SECRET

const INIT_PWD_SECRET = isDevEnv() ? '40811b16-5d91-44dc-95c8-d6c18bd25122' : `${uuid4()}${uuid4()}`
export const initPwdSecret = () => INIT_PWD_SECRET

export function createFrontUserTokens(userInfo) {
  const fun = 'createFrontUserTokens'
  try {
    const exp = timeEpochS(toInt(DEFAULT_EXP))
    const refreshTokenExpiration = timeEpochS(toInt(DEFAULT_EXP) * 10)
    delete userInfo?.password
    const { username, roles } = { ...userInfo }
    const issuer = getManagerJwtIssuer()
    return {
      [CONSOLE_TOKEN_NAME]: sign({ user: userInfo, roles, exp, iss: issuer }, JWT_SECRET),
      [PM_FRONT_TOKEN_NAME]: sign({ username, roles, exp, iss: issuer }, JWT_SECRET),
      [REFRESH_TOKEN_NAME]: sign({ tokenUse: 'refresh', exp: refreshTokenExpiration, iss: issuer }, JWT_SECRET, {
        algorithm: JWT_ALGORITHM,
        subject: username,
      }),
      exp,
      refreshTokenExpiration,
    }
  } catch (err) {
    logW(mod, `${fun}.err`, cleanErrMsg(err))
    throw err
  }
}

/**
 * Validate a native refresh token for the authenticated user and generate replacement tokens.
 * @param {object} req Express request containing the refresh cookie.
 * @returns {Promise<object>} Replacement tokens and their expiration times.
 * @throws {UnauthorizedError} If the user or refresh token is missing or invalid.
 */
export async function refreshTokens(req) {
  const fun = 'refreshTokens'
  let stage = 'token validation'
  try {
    const refreshToken = extractCookieFromReq(req, REFRESH_TOKEN_NAME)
    if (typeof refreshToken !== 'string' || !refreshToken) {
      logE(mod, fun, 'No refresh token found in request cookies')
      throw new UnauthorizedError('No refresh token found in request cookies', mod, fun)
    }

    const payload = verify(refreshToken, JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: getManagerJwtIssuer(),
    })
    if (typeof payload !== 'object' || payload.tokenUse !== 'refresh') {
      logE(mod, fun, `Invalid refresh token payload`)
      throw new UnauthorizedError('Invalid native refresh token', mod, fun)
    }

    if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
      logE(mod, fun, `Invalid refresh token payload`)
      throw new UnauthorizedError('Native refresh token subject is missing or empty', mod, fun)
    }
    if (!Number.isFinite(payload.exp)) {
      logE(mod, fun, `Invalid refresh token expiration: ${payload.exp}`)
      throw new UnauthorizedError('Native refresh token expiration is missing or not numeric', mod, fun)
    }

    stage = 'user lookup'
    const user = await dbGetUserByUsername(null, payload.sub)
    if (!user) {
      logE(mod, fun, `User not found for refresh token subject`)
      throw new UnauthorizedError('Native refresh user no longer exists', mod, fun)
    }

    stage = 'roles lookup'
    const roles = await dbGetUserRolesByUsername(null, user.username)
    if (!Array.isArray(roles) || roles.length === 0) {
      logE(mod, fun, `User has no current roles: ${user.username}`)
      throw new UnauthorizedError('Native refresh user has no current roles', mod, fun)
    }

    stage = 'token creation'
    let refreshedTokens = createFrontUserTokens({ ...user, roles })
    if (hasOAuth2AuthenticatorsConfigured()) {
      // if OAuth2 authenticators are configured, we also need to save the new refresh token in the database
      let token = new Token({
        userId: user.id,
        issuer: getManagerJwtIssuer(),
        token: refreshedTokens[REFRESH_TOKEN_NAME],
        expiresAt: refreshedTokens.refreshTokenExpiration,
      })
      await dbSaveToken(null, token)
    }

    return refreshedTokens
  } catch (err) {
    if (err instanceof JsonWebTokenError || err instanceof NotBeforeError) {
      const message = err instanceof TokenExpiredError ? 'Native refresh token has expired' : err.message
      logE(mod, `${fun}.err`, message)
      throw new UnauthorizedError(message, mod, fun)
    }
    logE(mod, `${fun}.err`, `${stage}: ${cleanErrMsg(err)}`)
    throw err
  }
}

export const login = async (req, reply, user) => {
  const fun = 'login'
  if (!user) return reply.status(401).send(ERR_401_MSG)
  try {
    const username = user.username
    if (isInvalidUsername(username)) {
      logW(mod, fun, USERNAME_RULE)
      return reply.status(400).json(new BadRequestError(USERNAME_RULE))
    }

    const roles = await dbGetUserRolesByUsername(null, username) // NO SONAR
    if (!roles?.length) {
      const errMsg = `Admin validation is required for this user: '${user.username}'`
      logW(mod, fun, errMsg)
      return await logout(req, reply, errMsg)
    }

    req.login(user, { session: false }, async (err) => {
      if (err) return reply.status(400).json({ errors: err })
      user.roles = roles
      const {
        consoleToken,
        pmFrontToken,
        [REFRESH_TOKEN_NAME]: refreshToken,
        exp,
        refreshTokenExpiration,
      } = createFrontUserTokens(user)

      // save refreshToken is database only if OAuth2 authenticators are configured, otherwise it is not needed
      if (hasOAuth2AuthenticatorsConfigured()) {
        let dbUser = await dbGetUserByUsername(null, username)
        let token = new Token({
          userId: dbUser.id,
          issuer: getManagerJwtIssuer(),
          token: refreshToken,
          expiresAt: refreshTokenExpiration,
        })
        await dbSaveToken(null, token)
      }

      // sameSite: 'Lax' ?
      return reply
        .status(200)
        .cookie(CONSOLE_TOKEN_NAME, consoleToken, getConsoleCookieOpts(exp))
        .cookie(PM_FRONT_TOKEN_NAME, pmFrontToken, getFrontCookieOpts(exp))
        .cookie(REFRESH_TOKEN_NAME, refreshToken, getConsoleCookieOpts(refreshTokenExpiration))
        .json({ username, roles })
    })
  } catch (err) {
    logE(mod, fun, err)
    await logout(req, reply)
    return reply.status(err?.statusCode || 501).send(err)
  }
}

export const logout = async (req, reply, msg) => {
  reply
    .status(msg ? 401 : 200)
    .cookie(CONSOLE_TOKEN_NAME, '', getConsoleCookieOpts(0))
    .cookie(PM_FRONT_TOKEN_NAME, '', getFrontCookieOpts(0))
    .cookie(REFRESH_TOKEN_NAME, '', getConsoleCookieOpts(0))

  if (hasOAuth2AuthenticatorsConfigured()) {
    let externalLogoutUrl = await getLogoutUrlAndDeleteToken(req)

    return reply.json({
      [CONSOLE_TOKEN_NAME]: '',
      [PM_FRONT_TOKEN_NAME]: '',
      message: msg || 'logout',
      logoutUri: externalLogoutUrl,
    })
  }

  return reply.json({ [CONSOLE_TOKEN_NAME]: '', [PM_FRONT_TOKEN_NAME]: '', message: msg || 'logout' })
}

// eslint-disable-next-line complexity
export async function getTokenFromStorageForUser(user) {
  const fun = 'getTokenFromStorageForUser'

  const delegationBody = {
    user_id: user.id,
    user_name: user.username || 'rudi_console',
    group_name: getConf('rudi_console', 'default_client_group', 'producer'),
  }
  // Let's offset the user id to not mess with Storage ids
  if (delegationBody.user_id < OFFSET_USR_ID) delegationBody.user_id += OFFSET_USR_ID
  // console.trace(`T (${fun})`, 'delegationBody', delegationBody)

  try {
    const storageRes = await axios.post(getStorageUrl('jwt/forge'), delegationBody, getStorageHeaders())
    if (!storageRes) throw Error(`No answer received from ${STORAGE} module`)
    const storageJwt = storageRes?.data?.token
    if (!storageJwt) throw new Error(`Unexpected response from ${STORAGE} while forging a token: ${storageRes.data}`)
    else return storageJwt
  } catch (err) {
    if (err.code === 'ECONNREFUSED')
      throw RudiError.createRudiHttpError(
        500,
        `Connection from “${MANAGER}” to “${STORAGE}” module failed: ` +
          `“${STORAGE}” module is apparently down, contact the RUDI node admin`
      )
    const rudiError = RudiError.createRudiHttpError(
      err.response?.data?.statusCode || err.response?.status,
      `Could not forge a token for user '${user.username}' on ${STORAGE}: ${cleanErrMsg(
        err.response?.data?.message || err.response?.data?.msg || err.message || err.response?.data
      )}`,
      mod,
      fun
    )

    logE(mod, fun, `Could not forge a token on ${STORAGE}: ${rudiError}`)
    throw rudiError
  }
}

let _cachedStorageJwt
export function getStorageJwt() {
  if (!isJwtValid(_cachedStorageJwt))
    _cachedStorageJwt = forgeToken(
      getPrvKey('storage'),
      {},
      {
        jti: uuid4(),
        iat: timeEpochS(),
        exp: timeEpochS(toInt(DEFAULT_EXP)),
        sub: 'auth',
        client_id: getIdForStorage(),
      }
    )
  return _cachedStorageJwt
}

let _cachedStorageHeaders
export function getStorageHeaders(additionalHeaders) {
  if (!isJwtValid(_cachedStorageJwt))
    _cachedStorageHeaders = {
      Authorization: `Bearer ${getStorageJwt()}`,
      Accept: 'application/json, text/plain, */*',
    }
  return { headers: { ..._cachedStorageHeaders, ...additionalHeaders } }
}

let _cachedCatalogJwt
export function getCatalogJwt() {
  if (!isJwtValid(_cachedCatalogJwt))
    _cachedCatalogJwt = forgeToken(
      getPrvKey('catalog'),
      {},
      { exp: timeEpochS(60), sub: getIdForCatalog(), req_mtd: 'all', req_url: 'all' }
    )
  return _cachedCatalogJwt
}

let _cachedCatalogHeaders = {}
export const getCatalogHeaders = (headersEntries) => {
  if (!isJwtValid(_cachedCatalogJwt))
    _cachedCatalogHeaders = { Authorization: `Bearer ${getCatalogJwt()}`, Accept: 'application/json, text/plain, */*' }

  return { headers: { ..._cachedCatalogHeaders, ...headersEntries } }
}

/**
 * Shortcut to call a key by name
 * @param {*} name
 * @return {string} path to the key
 */
const getKeyPath = (name) => {
  switch (name) {
    case 'api':
    case 'catalog':
      return getKeyForCatalog()
    case 'media':
    case 'storage':
      return getKeyForStorage()
    default:
      return getDefaultKey()
  }
}

const prvKeyCache = {}

/**
 * Access to local private keys
 * @param {string} name
 * @return {object} the private key
 */
const getPrvKey = (name) => {
  // Shortcuts
  switch (name) {
    case 'catalog':
    case 'catalog_key':
    case 'api':
    case 'api_key':
    case 'pm_api_key':
      name = 'catalog'
      break
    case 'storage':
    case 'storage_key':
    case 'media':
    case 'media_key':
    case 'pm_media_key':
      name = 'storage'
      break
    default:
      name = 'auth'
  }
  // If PEM is cached, let's return it
  if (prvKeyCache[name]) return prvKeyCache[name]
  const keyPath = getKeyPath(name)
  // log.d(mod, fun, `keyPath (${name}}: ${keyPath}`)
  prvKeyCache[name] = readPrivateKeyFile(keyPath)
  return prvKeyCache[name]
}

const managerPubKeys = []
let SSH_PUB_DIR = getSshPubDir()
export const getManagerPubKeys = () => {
  const fun = 'getManagerPubKeys'
  if (!SSH_PUB_DIR || managerPubKeys.length > 0) return managerPubKeys
  if (!existsSync(SSH_PUB_DIR)) {
    logW(mod, fun, `This folder does not exist '${SSH_PUB_DIR}'`)
    SSH_PUB_DIR = undefined
    return []
  }
  readdirSync(SSH_PUB_DIR).forEach((file) => {
    if (!file.endsWith('.pub')) return
    const pubKeyName = basename(file).slice(0, -4)
    // logD(mod, fun, `Found public key: '${pubKeyName}'`)
    try {
      const pubKeyPem = readFileSync(pathJoin(SSH_PUB_DIR, file))
      const pubKey = readPublicKeyPem(pubKeyPem)
      managerPubKeys.push({ name: pubKeyName, pem: pubKeyPem, key: pubKey })
    } catch (err) {
      logW(mod, fun, `This key couldn't be read: '${file}' | ERR: ${err}`)
    }
  })
  // logD(mod, fun, `Found public keys: '${beautify(Object.keys(managerPubKeys))}'`)

  return managerPubKeys
}
