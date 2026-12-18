// Dev proxy (`ng serve`): forwards the frontend calls to the local RUDI node Manager.
//
// The prefixes are read from the Manager INI conf (`[server]` section), so that `ng serve` uses the same URLs
// as the Manager in production. INI path: env MANAGER_USER_CONF (same variable as the Manager, relative paths
// are resolved from rudi-node-manager/), defaults to ../rudi-node-local/conf/rudi-manager-conf.ini
// Env MANAGER_URL / MANAGER_PREFIX / BACKEND_PREFIX override the INI values.
//
// Why not a JSON file: the proxy keys are computed from the INI conf and environment variables.
// Why `.mjs` and not `.js`: this file uses ES module syntax (`export default`), but the frontend
// package.json has no `"type": "module"`, so a `.js` file would be loaded as CommonJS and fail.
// The `.mjs` extension forces ESM loading without changing the package type.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const managerDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const iniPath = resolve(managerDir, process.env.MANAGER_USER_CONF ?? '../rudi-node-local/conf/rudi-manager-conf.ini')

/** Minimal INI reader: returns the `key = value` pairs of one section (quotes and comments removed) */
function readIniSection(filePath, section) {
  if (!existsSync(filePath)) return {}
  const values = {}
  let inSection = false
  for (const rawLine of readFileSync(filePath, 'utf-8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith(';') || line.startsWith('#')) continue
    const sectionMatch = /^\[(.+)\]$/.exec(line)
    if (sectionMatch) {
      inSection = sectionMatch[1].trim() === section
      continue
    }
    const kv = inSection && /^([^=]+?)\s*=\s*(.*)$/.exec(line)
    if (kv) values[kv[1]] = kv[2].replace(/\s+;.*$/, '').replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

const server = readIniSection(iniPath, 'server')

const MANAGER_URL = process.env.MANAGER_URL ?? `http://localhost:${server.listening_port || 3032}`
const MANAGER_PREFIX = process.env.MANAGER_PREFIX ?? server.manager_prefix ?? 'manager'
const BACKEND_PREFIX = process.env.BACKEND_PREFIX ?? server.backend_prefix ?? 'api'

const trimSlashes = (str) => `${str}`.replace(/^\/+|\/+$/g, '')
const backPath = `/${[MANAGER_PREFIX, BACKEND_PREFIX].map(trimSlashes).filter(Boolean).join('/')}`

const toManager = { target: MANAGER_URL, secure: false, changeOrigin: true }

console.log(`[proxy] INI: ${existsSync(iniPath) ? iniPath : 'not found, using defaults'}`)
console.log(`[proxy] conf + ${backPath} => ${MANAGER_URL}`)

export default {
  // The frontend calls 'conf' relatively to its <base href>: the Manager answers on any path ending with '/conf'
  '^.*/conf$': toManager,
  [backPath]: toManager,
}
