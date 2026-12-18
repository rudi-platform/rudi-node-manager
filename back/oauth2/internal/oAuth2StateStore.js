import { getConf } from '../../config/config.js'

const OAUTH2_STATE_TTL_SECONDS = Number.parseInt(getConf('auth_session', 'oauth2_state_ttl_seconds', 300), 10)
export const OAUTH2_STATE_TTL_MS = (Number.isNaN(OAUTH2_STATE_TTL_SECONDS) ? 300 : OAUTH2_STATE_TTL_SECONDS) * 1000

// In-memory transient state store used between /authorize redirect and callback.
const oauth2StateStore = new Map()

export function nowEpochMs() {
  return Date.now()
}

export function shortenStateForLogs(state) {
  if (!state) return ''
  const stateStr = `${state}`
  return stateStr.length > 12 ? `${stateStr.slice(0, 12)}...` : stateStr
}

function cleanupExpiredStateEntries() {
  const now = nowEpochMs()
  for (const [stateKey, stateContext] of oauth2StateStore.entries()) {
    if (!stateContext?.expiresAtMs || stateContext.expiresAtMs <= now) {
      oauth2StateStore.delete(stateKey)
    }
  }
}

export function saveOAuth2StateContext(state, stateContext) {
  cleanupExpiredStateEntries()
  oauth2StateStore.set(state, stateContext)
}

export function consumeOAuth2StateContext(state) {
  cleanupExpiredStateEntries()
  const stateContext = oauth2StateStore.get(state)
  oauth2StateStore.delete(state)
  return stateContext
}
