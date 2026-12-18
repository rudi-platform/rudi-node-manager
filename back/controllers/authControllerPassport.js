const mod = 'authController'

// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import { hashPassword, matchPassword } from '@aqmo.org/jwt-lib'

// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------
import {
  dbGetHashedPassword,
  dbHashAndUpdatePassword,
  dbOpen,
  dbRegisterUser,
  dbUpdatePasswordWithField,
} from '../database/database.js'
import { BadRequestError, RudiError, UnauthorizedError } from '../utils/errors.js'
import { logD, logE, logI, logW } from '../utils/logger.js'
import { passportAuthenticate } from '../utils/passportSetup.js'
import { ERR_401_MSG, initPwdSecret, isInvalidUsername, login, logout, USERNAME_RULE } from '../utils/secu.js'
import { decodeBase64, decodeBase64url, toBase64 } from '../utils/utils.js'
import { formatError } from './errorHandler.js'

// -------------------------------------------------------------------------------------------------
// Controllers
// -------------------------------------------------------------------------------------------------
/**
 * Used for a user to login
 * @param {*} req
 * @param {*} reply
 * @param {*} next
 * @returns {Object} user info
 */
export async function postLogin(req, reply, next) {
  const fun = 'postLogin'
  // log.d(mod, 'postLogin', '<--')
  passportAuthenticate('local', async (err, user, info) => {
    if (err) {
      logW(mod, fun, err)
      return err.statusCode == 401
        ? reply.status(401).send('Utilisateur ou mot de passe incorrect')
        : reply.status(400).send(err)
    }

    if (isInvalidUsername(user.username)) {
      logW(mod, fun, USERNAME_RULE)
      return reply.status(400).json(new BadRequestError(USERNAME_RULE))
    }

    try {
      await login(req, reply, user)
    } catch (err) {
      logE(mod, fun, err)
      await logout(req, reply)
      return reply.status(err?.statusCode ?? 501).send(err)
    }
    // TODO : remove .json() for cookie only? or give refresh token instead
  })(req, reply, next)
}

export async function postRegister(req, reply) {
  const fun = 'postRegister'
  try {
    const { username, email, password, confirmPassword } = req.body
    if (!password || password !== confirmPassword)
      throw new BadRequestError('Password and its confirmation should not be null and be the same.')
    if (isInvalidUsername(username)) {
      logW(mod, fun, USERNAME_RULE)
      return reply.status(400).json(new BadRequestError(USERNAME_RULE))
    }
    const user = await dbRegisterUser(null, { username, email, password })
    reply.status(200).send(user)
  } catch (err) {
    logE(mod, fun, err)
    try {
      reply.status(err.code ?? 400).send(err.message)
    } catch (e) {
      logE(mod, fun, e)
      return
    }
  }
}
export function postForgot(req, reply, next) {
  const fun = 'postForgot'
  try {
    // TODO
  } catch (err) {
    logE(mod, fun, err)
    throw err
  }
}

const INIT_PWD = initPwdSecret()

export async function putPassword(req, reply, next) {
  const fun = 'changePwd'
  logD(fun)
  try {
    const { username, password, newPassword, confirmNewPassword } = req.body
    if (
      isInvalidUsername(username) ||
      !password ||
      !newPassword ||
      newPassword === password ||
      newPassword !== confirmNewPassword
    ) {
      const errMsg = 'Prerequisites not met'
      logW(mod, fun, errMsg)
      return reply.status(401).send(errMsg)
    }
    const db = dbOpen()
    const dbUserInfo = await dbGetHashedPassword(db, username)
    const dbUserHash = dbUserInfo?.password
    const updatePwd = (db, username, newPassword) =>
      dbHashAndUpdatePassword(db, username, newPassword)
        .then(() => reply.json({ username }))
        .catch((err) => {
          logE(mod, fun, err)
          reply.status(400).send(err.message)
        })
    if (matchPassword(INIT_PWD, dbUserHash)) return updatePwd(db, username, newPassword)

    passportAuthenticate('local', (err, user, info) => {
      // logD(mod, fun, `err:\n${err}\n\nuser:\n${user}\n\ninfo: ${info}`)
      if (err) return reply.status(400).send(err)
      if (!user) {
        const errMsg = info.message ?? 'User not found'
        logW(mod, fun, errMsg)
        return reply.status(401).send(ERR_401_MSG)
      }
      return updatePwd(db, username, newPassword)
    })(req, reply, next)
  } catch (err) {
    logE(mod, fun, err)
    reply.status(400).send(err)
  }
}

export async function resetPassword(req, reply, next) {
  try {
    // ONLY ADMIN !
    const { id } = req.params
    if (id === 0) throw new UnauthorizedError(`Le mot de passe du SU ne peut être modifié via l'API`)
    await dbUpdatePasswordWithField(null, 'id', id, hashPassword(INIT_PWD))
    reply.status(200).send(`Password reinitialized for user ${id}`)
  } catch (err) {
    const error = formatError(err, req, { opType: 'reset_pwd' })
    try {
      return reply.status(err.statusCode).json(new RudiError(error.message))
    } catch (e) {
      logE(mod, 'resetPassword', e)
    }
  }
}

/**
 *
 * @param {String} pwd the user's password
 * @param {String} usr the user's name
 * @param {String} encoding input encoding of both username and password
 * @returns if usr was defined: a base64 encoded string with colon-separated <username>:<hashed password>. Otherwise : the hashed password (not encoded)
 */
export function hashCredentials(pwd, usr, encoding) {
  const fun = 'hashCredentials'
  if (!pwd) throw new BadRequestError('Input password should be defined')
  if (isInvalidUsername(usr)) {
    logW(mod, fun, USERNAME_RULE)
    throw new BadRequestError(USERNAME_RULE)
  }
  logI(mod, fun, `encoding: ${encoding}`)
  logI(mod, fun, `encoding: ${encoding == undefined}`)
  let decode
  switch (encoding?.toLowerCase()) {
    case 'base64':
      decode = (x) => decodeBase64(x)
      break
    case 'base64url':
      decode = (x) => decodeBase64url(x)
      break
    case undefined:
      decode = (x) => x
      break
    default:
      throw new BadRequestError(`When defined, input encoding should be 'base64' or 'base64url', got '${encoding}'`)
  }
  if (usr) return toBase64(`${decode(usr)}:${hashPassword(decode(pwd))}`)
  return hashPassword(decode(pwd))
}

export function decodeCredentials(b64Credentials) {
  let creds
  try {
    creds = decodeBase64(b64Credentials)
  } catch {
    throw new BadRequestError('The input credentials should be base 64 encoded')
  }
  try {
    const [usr, pwd] = creds.split(':')
    if (isInvalidUsername(usr))
      throw new BadRequestError('Username should be less than 60 characters and only letters.')
    return [usr, pwd]
  } catch {
    throw new BadRequestError('Credentials should be a <usr>:<pwd> string')
  }
}
