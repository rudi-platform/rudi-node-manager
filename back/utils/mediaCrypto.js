/**
 * Encryption and checksum helpers for the media files uploaded through the Manager.
 *
 * The encryption format is the one historically produced by the legacy console in the browser
 * (console/public/js/RudiCrypto.js) and expected by the Portal (RudiAlgorithmSpec.DEFAULT):
 * ```
 *            ┌─── Encrypted with the RSA-OAEP public key (SHA-256, MGF1 SHA-256)
 * +----------------------+-----+
 * | (AesKey + IV)[crypt] |     |
 * +----------------------+     |
 * |                            | <── Encrypted with a random AES-256-GCM key and a 96 bit IV
 * |        (File)[crypt]       |
 * |                            |
 * +----------------------------+
 * |      AES-GCM auth tag      | <── 128 bits, appended like WebCrypto does
 * +----------------------------+
 * ```
 * Everything is streamed: the file is never fully loaded in the Manager memory.
 */

// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import { constants, createCipheriv, createHash, createPublicKey, publicEncrypt, randomBytes } from 'node:crypto'
import { Transform } from 'node:stream'

// -------------------------------------------------------------------------------------------------
// Constants
// -------------------------------------------------------------------------------------------------
/** Suffix added to the name and to the MIME type of an encrypted file */
export const CRYPT_SUFFIX = '+crypt'

/** Size (in bytes) of the AES-GCM key: AES-256 */
const AES_GCM_KEY_SIZE = 32
/** Size (in bytes) of the AES-GCM initialization vector */
const AES_GCM_IV_SIZE = 12
/** Size (in bytes) of the AES-GCM authentication tag */
const AES_GCM_TAG_SIZE = 16
/** Hash function used by RSA-OAEP (both for OAEP and MGF1) */
const RSA_OAEP_HASH = 'sha256'
/** Length of the public key excerpt stored in the media connector parameters */
const PUB_KEY_CUT_LENGTH = 64

/** Checksum algorithm, as declared in the RUDI media metadata */
export const CHECKSUM_ALGO = 'SHA-256'
/** Matching hash function for node:crypto */
const CHECKSUM_HASH = 'sha256'

// -------------------------------------------------------------------------------------------------
// Functions
// -------------------------------------------------------------------------------------------------
/**
 * Parse a PEM encoded public key and ensure it is an RSA key.
 * @param {string} pem PEM encoded RSA public key
 * @returns {KeyObject} the parsed public key
 * @throws {Error} if the key cannot be parsed or is not an RSA key
 */
const getRsaPublicKey = (pem) => {
  const publicKey = createPublicKey(pem)
  if (publicKey.asymmetricKeyType !== 'rsa')
    throw new Error(`An RSA public key is expected, got: '${publicKey.asymmetricKeyType}'`)
  return publicKey
}

/**
 * Get the excerpt of a public key that is stored in the media connector parameters
 * ('pub_key_cut'), i.e. the first 64 characters of its base64 content.
 * @param {string} pem PEM encoded public key
 * @returns {string} the first base64 characters of the key
 */
export const getPubKeyCut = (pem) =>
  `${pem}`
    .replace(/-----[^-]+-----/g, '')
    .replace(/\s/g, '')
    .slice(0, PUB_KEY_CUT_LENGTH)

/**
 * Create a Transform stream that encrypts the data that goes through it (RSA-OAEP + AES-GCM).
 * The output is: RSA-OAEP(AesKey + IV) | AES-GCM(data) | AES-GCM auth tag
 * `getEncryptedSize(fileSize)` returns the size of the output for an input of `fileSize` bytes.
 * @param {string} pem PEM encoded RSA public key
 * @returns {Transform} the encrypting stream
 */
export const createRsaOaepAesGcmEncryptor = (pem) => {
  const publicKey = getRsaPublicKey(pem)

  // A new key and a new IV are generated for each file
  const aesKey = randomBytes(AES_GCM_KEY_SIZE)
  const iv = randomBytes(AES_GCM_IV_SIZE)
  const cipher = createCipheriv('aes-256-gcm', aesKey, iv, { authTagLength: AES_GCM_TAG_SIZE })

  // Header of the encrypted file: the AES key and the IV encrypted with the RSA public key
  const encryptedAesKeyAndIv = publicEncrypt(
    { key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: RSA_OAEP_HASH },
    Buffer.concat([aesKey, iv])
  )

  let isHeaderSent = false
  const pushHeaderOnce = (stream) => {
    if (isHeaderSent) return
    stream.push(encryptedAesKeyAndIv)
    isHeaderSent = true
  }

  const encryptor = new Transform({
    transform(chunk, encoding, callback) {
      try {
        pushHeaderOnce(this)
        callback(null, cipher.update(chunk))
      } catch (err) {
        callback(err)
      }
    },
    flush(callback) {
      try {
        // An empty file still gets its header
        pushHeaderOnce(this)
        this.push(cipher.final())
        callback(null, cipher.getAuthTag())
      } catch (err) {
        callback(err)
      }
    },
  })
  // AES-GCM does not change the data size: only the RSA header and the auth tag are added
  encryptor.getEncryptedSize = (fileSize) => encryptedAesKeyAndIv.length + fileSize + AES_GCM_TAG_SIZE
  return encryptor
}

/**
 * Create a pass-through stream that computes the checksum and the size of the data that goes
 * through it.
 * Once the stream has ended, `getChecksum()` returns the checksum in the RUDI format
 * ({ algo, hash }) and `getSize()` the number of bytes that went through.
 * @returns {Transform} the hashing stream
 */
export const createChecksumPassThrough = () => {
  const hash = createHash(CHECKSUM_HASH)
  let size = 0
  let digest

  const stream = new Transform({
    transform(chunk, encoding, callback) {
      hash.update(chunk)
      size += chunk.length
      callback(null, chunk)
    },
    flush(callback) {
      digest = hash.digest('hex')
      callback()
    },
  })
  stream.getChecksum = () => (digest ? { algo: CHECKSUM_ALGO, hash: digest } : undefined)
  stream.getSize = () => size
  return stream
}
