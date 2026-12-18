import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable, map } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { DynamicFormDesc, MediaUploadResult } from '../models/dynamicForm.type'

export type SortDirection = 'asc' | 'desc'

export interface CatalogQueryParams {
  limit?: number
  offset?: number
  sort_by?: string
  sort_dir?: SortDirection
  filter_metadata?: string
  filter_theme?: string
  filter_keywords?: string[]
  filter_producer?: string
  searchTerms?: string
}

export type MetadataSortField =
  | 'dataset_dates.updated'
  | 'producer.organization_name'
  | 'resource_title'
  | 'metadata_status'
export const METADATA_PAGE_SIZE = 20

type HttpParams = Record<string, string | number | boolean>

function toHttpParams(params?: CatalogQueryParams): HttpParams {
  if (!params) return {}
  const { sort_by, sort_dir, filter_keywords, filter_producer, filter_metadata, filter_theme, ...rest } = params
  const result = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as HttpParams
  if (sort_by) result['sort_by'] = sort_dir === 'desc' ? `-${sort_by}` : sort_by
  if (filter_keywords?.length) result['keywords'] = filter_keywords.join(',')
  if (filter_producer) result['producer.organization_name'] = filter_producer
  if (filter_metadata) result['metadata_status'] = filter_metadata
  if (filter_theme) result['theme'] = filter_theme
  return result
}

const METADATA_OBJECT_TYPE = 'resources'
const METADATA_ID_KEY = 'global_id'

@Injectable({ providedIn: 'root' })
export class DynamicFormService {
  constructor(private readonly http: HttpClient) {}

  getForm(): Observable<DynamicFormDesc> {
    return this.http.get<DynamicFormDesc>(API_ENDPOINTS.open.dynamicMetadata, { withCredentials: true })
  }

  getRecords(params?: CatalogQueryParams): Observable<Record<string, unknown>[]> {
    if (params?.searchTerms) {
      const { searchTerms, ...rest } = params
      const httpParams: Record<string, string | number | boolean> = { ...toHttpParams(rest), [searchTerms]: '' }
      return this.http
        .get<
          { total: number; items: Record<string, unknown>[] } | Record<string, unknown>[]
        >(API_ENDPOINTS.catalog.objectSearch(METADATA_OBJECT_TYPE), { params: httpParams, withCredentials: true })
        .pipe(map((res) => (Array.isArray(res) ? res : ((res as { items: Record<string, unknown>[] }).items ?? []))))
    }
    return this.http.get<Record<string, unknown>[]>(API_ENDPOINTS.catalog.objectList(METADATA_OBJECT_TYPE), {
      params: toHttpParams(params),
      withCredentials: true,
    })
  }

  getCountBy(countBy: string): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(API_ENDPOINTS.catalog.objectList(METADATA_OBJECT_TYPE), {
      params: { count_by: countBy },
      withCredentials: true,
    })
  }

  getRecordById(id: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(API_ENDPOINTS.catalog.objectById(METADATA_OBJECT_TYPE, id), {
      withCredentials: true,
    })
  }

  createRecord(record: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(API_ENDPOINTS.catalog.objectList(METADATA_OBJECT_TYPE), record, {
      withCredentials: true,
    })
  }

  updateRecord(record: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(API_ENDPOINTS.catalog.objectList(METADATA_OBJECT_TYPE), record, {
      withCredentials: true,
    })
  }

  deleteRecord(record: Record<string, unknown>): Observable<void> {
    const id = record[METADATA_ID_KEY] as string
    return this.http.delete<void>(API_ENDPOINTS.catalog.objectById(METADATA_OBJECT_TYPE, id), {
      withCredentials: true,
    })
  }

  /**
   * Uploads the file of a FILE media already saved in the Catalog with its metadata.
   * The Manager stores it on Storage (encrypted if a public key is given) and commits it,
   * which allows the metadata to be sent to the Portal.
   * @param mediaId id of the media described in the metadata
   * @param file file to upload, sent as a raw body
   * @param pubKeyName name of the public key used to encrypt the file (no encryption if not set)
   */
  uploadMediaFile(mediaId: string, file: File, pubKeyName?: string): Observable<MediaUploadResult> {
    return this.http.post<MediaUploadResult>(API_ENDPOINTS.storage.mediaUpload(mediaId), file, {
      headers: { 'Content-Type': 'application/octet-stream' },
      params: pubKeyName ? { pub_key_name: pubKeyName } : {},
      withCredentials: true,
    })
  }
}
