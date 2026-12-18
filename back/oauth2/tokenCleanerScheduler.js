import { getTokenCleanupIntervalMs } from '../config/config.js'
import { deleteExpiredTokens } from '../database/database.js'
import { logD, logE, logI } from '../utils/logger.js'
import { hasOAuth2AuthenticatorsConfigured } from './oAuth2AuthenticatorHelper.js'

const mod = 'tokenCleanerScheduler'

let timer = null
let isRunning = false

async function cleanExpiredTokens() {
  const fun = 'cleanExpiredTokens'
  // Avoid overlapping runs if a purge takes longer than the interval
  if (isRunning) {
    return
  }

  isRunning = true

  try {
    const { deletedCount } = await deleteExpiredTokens(null)
    logD(mod, fun, `${deletedCount} expired token(s) purged`)
  } catch (err) {
    logE(mod, fun, `Token purge failed: ${err?.message}`)
  } finally {
    isRunning = false
  }
}

/**
 * Start the periodic purge of expired tokens.
 * Does nothing if no OAuth2 authenticator is configured or if already started.
 */
export function startTokenCleanerScheduler() {
  const fun = 'startTokenCleanerScheduler'
  if (timer) {
    return
  }

  if (!hasOAuth2AuthenticatorsConfigured()) {
    logD(mod, fun, 'No OAuth2 authenticator configured: token cleaner not started')
    return
  }

  const intervalMs = getTokenCleanupIntervalMs()
  timer = setInterval(cleanExpiredTokens, intervalMs)
  timer.unref() // do not prevent the process from exiting
  logI(mod, fun, `Token cleaner started (every ${intervalMs} ms)`)
}

export function stopTokenCleanerScheduler() {
  if (!timer) {
    return
  }

  clearInterval(timer)
  timer = null
}
