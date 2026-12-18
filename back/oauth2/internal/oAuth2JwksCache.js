import { LRUCache } from 'lru-cache'
import { getOAuth2JwksCacheTtl } from '../../config/config.js'

const options = {
  max: 20,
  ttl: getOAuth2JwksCacheTtl(),
  updateAgeOnGet: false,
  updateAgeOnHas: false,
}

export const OAuth2JwksCache = new LRUCache(options)
