/**
 * Represents a mapping between RUDI user attribute and OAuth2 attribute
 */
export class OAuth2AttributeMapping {
  constructor({ userAttribute, oauth2Attribute }) {
    this.userAttribute = userAttribute // UserAttribute enum
    this.oauth2Attribute = oauth2Attribute // string
  }
}
