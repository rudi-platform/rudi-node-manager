/**
 * * Class representing a Token.
 * @class
 * @property {number} id - Unique identifier of the token.
 * @property {number} userId - Identifier of the user associated with the token.
 * @property {string} issuer - Issuer of the token.
 * @property {string} token - Value of the token.
 * @property {number} expiresAt - Expiration date of the token (timestamp).
 */
export class Token {
  constructor({ id, userId, issuer, token, expiresAt }) {
    this.id = id // integer - identifiant unique du token
    this.userId = userId // integer - identifiant de l'utilisateur associé au token
    this.issuer = issuer // string - émetteur du token (issuer)
    this.token = token // string - valeur du token
    this.expiresAt = expiresAt // timestamp - date d'expiration du token (timestamp)
  }
}
