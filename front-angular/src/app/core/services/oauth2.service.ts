import { Injectable } from '@angular/core'
import { Observable } from 'rxjs'
import { OAuth2AuthenticatorDescription } from '@/app/core/models/oauth2AuthenticatorDescription.type'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { HttpClient } from '@angular/common/http'

@Injectable({ providedIn: 'root' })
export class Oauth2Service {
  constructor(private http: HttpClient) {}

  getOAuth2Authenticators(): Observable<OAuth2AuthenticatorDescription[]> {
    return this.http.get<OAuth2AuthenticatorDescription[]>(API_ENDPOINTS.oauth2.authenticators)
  }

  getOAuth2AuthenticatorIcon(authenticatorName: string): Observable<Blob> {
    return this.http.get(API_ENDPOINTS.oauth2.authenticatorIcon(authenticatorName), { responseType: 'blob' })
  }
}
