import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { Contact } from '../models/contact.type'

export type SortDirection = 'asc' | 'desc'

export type ContactSortField = 'contact_id' | 'contact_name' | 'email'

export const CONTACTS_PAGE_SIZE = 20

export interface ContactQueryParams {
  limit?: number
  offset?: number
  sort_by?: ContactSortField
  sort_dir?: SortDirection
}

type HttpParams = Record<string, string | number | boolean>

function toHttpParams(params?: ContactQueryParams): HttpParams {
  if (!params) return {}
  const { sort_by, sort_dir, ...rest } = params
  const result = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as HttpParams
  if (sort_by) result['sort_by'] = sort_dir === 'desc' ? `-${sort_by}` : sort_by
  return result
}

@Injectable({ providedIn: 'root' })
export class ContactsService {
  constructor(private readonly http: HttpClient) {}

  getContacts(params?: ContactQueryParams): Observable<Contact[]> {
    return this.http.get<Contact[]>(API_ENDPOINTS.catalog.contacts, {
      params: toHttpParams(params),
      withCredentials: true,
    })
  }

  createContact(contact: Contact): Observable<Contact> {
    return this.http.post<Contact>(API_ENDPOINTS.catalog.contacts, contact, { withCredentials: true })
  }

  updateContact(contact: Contact): Observable<Contact> {
    return this.http.put<Contact>(API_ENDPOINTS.catalog.contacts, contact, { withCredentials: true })
  }

  deleteContact(contactId: string): Observable<void> {
    return this.http.delete<void>(`${API_ENDPOINTS.catalog.contacts}/${contactId}`, { withCredentials: true })
  }
}
