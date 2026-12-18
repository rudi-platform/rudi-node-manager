import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { map, Observable, of } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { Organization } from '../models/organization.type'
import { ConfService } from '@/app/core/services/conf.service'

@Injectable({ providedIn: 'root' })
export class OrganizationsService {
  constructor(
    private http: HttpClient,
    private readonly confService: ConfService
  ) {}

  getOrganizations(): Observable<Organization[]> {
    return this.http.get<Organization[]>(API_ENDPOINTS.catalog.organizations, { withCredentials: true })
  }

  getOrganization(organizationId: string): Observable<Organization> {
    return this.http.get<Organization>(API_ENDPOINTS.catalog.organizationById(organizationId), { withCredentials: true })
  }

  /**
   * When a Portal is connected, fresh data are fetched from the Portal and saved locally before
   * being returned. Otherwise, the local organization is returned.
   */
  refreshOrganization(organizationId: string): Observable<Organization> {
    if (!this.confService.isPortalConnected()) return this.getOrganization(organizationId)
    return this.http.get<Organization>(API_ENDPOINTS.catalog.portalOrganizationById(organizationId), {
      withCredentials: true,
    })
  }

  syncOrganizationLogos(): Observable<Organization[]> {
    if (!this.confService.isPortalConnected()) return of([])
    return this.http.post<Organization[]>(API_ENDPOINTS.catalog.portalOrganizationLogos, {}, { withCredentials: true })
  }

  getImageUrl(organization: Organization): string | null {
    const storageUrl = this.confService.currentConf?.storagePubUrl
    if (!storageUrl || !organization.organization_image) return null
    return `${storageUrl.replace(/\/$/, '')}/download/${organization.organization_image}`
  }

  createOrganization(organization: Organization): Observable<Organization> {
    return this.http.post<Organization>(API_ENDPOINTS.catalog.organizations, organization, { withCredentials: true })
  }

  uploadOrganizationImage(image: File): Observable<{ media_id: string }> {
    return this.http.post<{ media_id: string }>(API_ENDPOINTS.storage.organizationImage, image, {
      headers: { 'Content-Type': image.type, 'X-File-Name': encodeURIComponent(image.name) },
      withCredentials: true,
    })
  }

  updateOrganization(organization: Organization): Observable<Organization> {
    return this.http.put<Organization>(API_ENDPOINTS.catalog.organizations, organization, { withCredentials: true })
  }

  deleteOrganization(organizationId: string): Observable<void> {
    return this.http.delete<void>(API_ENDPOINTS.catalog.organizationById(organizationId), { withCredentials: true })
  }

  searchPortalOrganizations(criteria: { id?: string; name?: string }): Observable<Organization[]> {
    const params: Record<string, string> = {}
    const withWildcard = (value: string) => (value.endsWith('*') ? value : `${value}*`)
    if (criteria.id) params['uuid'] = withWildcard(criteria.id)
    if (criteria.name) params['name'] = withWildcard(criteria.name)
    return this.http
      .get<unknown>(API_ENDPOINTS.catalog.portalOrganizations, { params, withCredentials: true })
      .pipe(map((res) => this.extractOrganizations(res)))
  }

  private extractOrganizations(res: unknown): Organization[] {
    const body = res as Record<string, unknown> | null
    const list = Array.isArray(res)
      ? res
      : ((['elements', 'content', 'items', 'results', 'data', 'organizations'] as const)
          .map((key) => body?.[key])
          .find(Array.isArray) as unknown[] | undefined) ?? (body && (body['uuid'] || body['organization_id']) ? [body] : [])
    return (list as Record<string, any>[]).map((org) => ({
      ...org,
      organization_id: org['organization_id'] ?? org['uuid'] ?? org['id'],
      organization_name: org['organization_name'] ?? org['name'],
      organization_summary: org['organization_summary'] ?? org['description'],
      organization_address: org['organization_address'] ?? org['address'],
    })) as Organization[]
  }

  attachOrganization(organizationId: string): Observable<void> {
    return this.http
      .post(API_ENDPOINTS.catalog.attachOrganization(organizationId), {}, { withCredentials: true, responseType: 'text' })
      .pipe(map(() => undefined))
  }

  detachOrganization(organizationId: string): Observable<void> {
    return this.http
      .post(API_ENDPOINTS.catalog.detachOrganization(organizationId), {}, { withCredentials: true, responseType: 'text' })
      .pipe(map(() => undefined))
  }
}
