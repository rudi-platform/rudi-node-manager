import { promises as fs, createReadStream } from 'node:fs'
import { extname, basename, resolve } from 'node:path'
import { logD, logE } from '../../utils/logger.js'
import { getRootDir, pathJoin } from '../../utils/utils.js'

const srcMod = 'DocumentContent'

/**
 * Devinette simple du MIME type basée sur l'extension de fichier
 * Adapté pour les icônes OAuth2 (PNG, SVG, JPG, GIF, etc.)
 *
 * @param {String} filePath - Chemin ou nom du fichier
 * @returns {String} MIME type (ex: 'image/png')
 */
function guessMimeType(filePath) {
  const mimeTypeMap = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.bmp': 'image/bmp',
  }

  const ext = extname(filePath).toLowerCase()
  return mimeTypeMap[ext] || 'application/octet-stream'
}

/**
 * Wrapper équivalent à la classe Java DocumentContent
 * Encapsule une ressource avec ses métadonnées pour la servir au frontend
 *
 * Concept Java :
 * - fileName: String
 * - contentType: String (MIME type)
 * - fileSize: long
 * - file: File (référence direct pour filesystem)
 * - fileStream: InputStream (stream pour HTTP/classpath)
 * - url: String (URL externe, rarement utilisé)
 */
export class DocumentContent {
  constructor(fileName, contentType, fileSize, fileBuffer = null, fileStream = null) {
    this.fileName = fileName
    this.contentType = contentType
    this.fileSize = fileSize
    this.fileBuffer = fileBuffer // Buffer entier en mémoire (bytes)
    this.fileStream = fileStream // ReadableStream (pour streaming)
  }

  /**
   * Charge une ressource Spring-style et la convertit en DocumentContent.
   * C'est l'équivalent de DocumentContent.fromResource() de Java.
   *
   * Abstrait l'accès à :
   * - Fichiers locaux (filesystem)
   * - URLs externes (HTTP/HTTPS)
   * - Classpath (converti en chemin relatif au projet)
   *
   * @param {String} resourcePath - Chemin du fichier ou URL
   * @param {Boolean} useStream - true = utiliser un stream, false = charger entièrement en mémoire
   * @returns {Promise<DocumentContent>}
   * @throws {Error} Si la ressource ne peut pas être chargée
   */
  static async fromResource(resourcePath, useStream = false) {
    const srcFun = 'fromResource'

    if (!resourcePath) {
      throw new Error('resourcePath is required')
    }

    logD(srcMod, srcFun, `Loading resource: ${resourcePath} (useStream=${useStream})`)

    // Détecter le type de source
    if (resourcePath.startsWith('http://') || resourcePath.startsWith('https://')) {
      // C'est une URL externe
      return await this.fromUrl(resourcePath, useStream)
    } else if (resourcePath.startsWith('classpath:')) {
      // Convertir classpath: en chemin relatif
      const relativePath = resourcePath.replace('classpath:', '')
      return await this.fromFilesystem(relativePath, useStream)
    } else {
      // C'est un chemin fichier
      return await this.fromFilesystem(resourcePath, useStream)
    }
  }

  /**
   * Charger depuis le filesystem.
   * Équivalent Java : if (resource.isFile()) { ... }
   *
   * Stratégies :
   * - useStream=false : Charger le fichier entièrement en mémoire (simple, pour petits fichiers)
   * - useStream=true  : Retourner un stream (économe, pour gros fichiers)
   *
   * @param {String} filePath - Chemin du fichier (relatif ou absolu)
   * @param {Boolean} useStream - Utiliser un stream ou un buffer
   * @returns {Promise<DocumentContent>}
   */
  static async fromFilesystem(filePath, useStream = false) {
    const srcFun = 'fromFilesystem'

    try {
      // Résoudre le chemin absolu à partir de la racine du projet rudi-node-manager
      const projectRoot = getRootDir()
      // Enlever le leading slash si présent
      const cleanPath = filePath.startsWith('/') ? filePath.substring(1) : filePath
      const absolutePath = pathJoin(projectRoot, cleanPath)

      logD(srcMod, srcFun, `Loading from filesystem: ${absolutePath}`)

      // Récupérer les métadonnées du fichier
      const stats = await fs.stat(absolutePath)
      const fileName = basename(filePath)
      const contentType = guessMimeType(filePath)

      if (useStream) {
        // Cas 2 en Java : retourner un stream (économe en mémoire)
        const fileStream = createReadStream(absolutePath)
        logD(srcMod, srcFun, `Returning stream: ${fileName} (size: ${stats.size})`)
        return new DocumentContent(fileName, contentType, stats.size, null, fileStream)
      } else {
        // Cas 1 en Java : charger le fichier entièrement en mémoire
        const fileBuffer = await fs.readFile(absolutePath)
        logD(srcMod, srcFun, `Returned buffer: ${fileName} (size: ${stats.size})`)
        return new DocumentContent(fileName, contentType, stats.size, fileBuffer, null)
      }
    } catch (error) {
      logE(srcMod, srcFun, `Failed to load resource from filesystem: ${filePath}. ${error.message}`)
      throw new Error(`Failed to load resource from filesystem: ${filePath}. ${error.message}`)
    }
  }

  /**
   * Charger depuis une URL HTTP/HTTPS.
   * Équivalent Java : ResourceLoader avec préfixe http:// ou https://
   *
   * @param {String} url - URL complète de la ressource
   * @param {Boolean} useStream - Utiliser un stream ou un buffer
   * @returns {Promise<DocumentContent>}
   */
  static async fromUrl(url, useStream = false) {
    const srcFun = 'fromUrl'

    try {
      logD(srcMod, srcFun, `Loading from URL: ${url}`)

      // Utiliser fetch (disponible en Node.js 18+)
      const response = await fetch(url)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const fileName = url.split('/').pop() || 'unknown'
      const contentType = response.headers.get('content-type') || 'application/octet-stream'
      const contentLength = parseInt(response.headers.get('content-length') || '-1')

      if (useStream) {
        // Retourner un stream depuis la réponse HTTP
        logD(
          srcMod,
          srcFun,
          `Returning HTTP stream: ${fileName} (size: ${contentLength > 0 ? contentLength : 'unknown'})`
        )
        return new DocumentContent(fileName, contentType, contentLength, null, response.body)
      } else {
        // Charger entièrement en mémoire
        const arrayBuffer = await response.arrayBuffer()
        const fileBuffer = Buffer.from(arrayBuffer)
        logD(srcMod, srcFun, `Returned HTTP buffer: ${fileName} (size: ${fileBuffer.length})`)
        return new DocumentContent(fileName, contentType, fileBuffer.length, fileBuffer, null)
      }
    } catch (error) {
      logE(srcMod, srcFun, `Failed to load resource from URL: ${url}. ${error.message}`)
      throw new Error(`Failed to load resource from URL: ${url}. ${error.message}`)
    }
  }
}
