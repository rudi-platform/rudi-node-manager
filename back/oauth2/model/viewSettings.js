import { Link } from './link.js'

/**
 * Represents view settings for OAuth2 authenticator display
 */
export class ViewSettings {
  constructor({ isolated, cssClass, iconUrl, hoverIconUrl, links }) {
    this.isolated = isolated // boolean - bloc séparé dans la doc et UIs
    this.cssClass = cssClass // string - classe CSS
    this.iconUrl = iconUrl // string - URL de l'icône
    this.hoverIconUrl = hoverIconUrl // string - URL de l'icône au survol
    this.links = (links || []).map((link) => (link instanceof Link ? link : new Link(link)))
  }
}
