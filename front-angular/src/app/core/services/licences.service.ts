import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { Licence } from '../models/licence.type'

@Injectable({ providedIn: 'root' })
export class LicencesService {
  constructor(private http: HttpClient) {}

  getLicences(): Observable<Licence[]> {
    return this.http.get<Licence[]>(API_ENDPOINTS.catalog.licences, { withCredentials: true })
  }
}
