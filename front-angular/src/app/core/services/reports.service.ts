import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { Report } from '../models/report.type'

export type SortDirection = 'asc' | 'desc'

export type ReportSortField = 'report_id' | 'resource_title' | 'submission_date' | 'integration_status' | 'version'

export const REPORTS_PAGE_SIZE = 20

export interface ReportQueryParams {
  limit?: number
  offset?: number
  sort_by?: ReportSortField
  sort_dir?: SortDirection
  resource_id?: string
}

type HttpParams = Record<string, string | number | boolean>

function toHttpParams(params?: ReportQueryParams): HttpParams {
  if (!params) return {}
  const { sort_by, sort_dir, ...rest } = params
  const result = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as HttpParams
  if (sort_by) result['sort_by'] = sort_dir === 'desc' ? `-${sort_by}` : sort_by
  return result
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  constructor(private readonly http: HttpClient) {}

  getReports(params?: ReportQueryParams): Observable<Report[]> {
    return this.http.get<Report[]>(API_ENDPOINTS.catalog.reports, {
      params: toHttpParams(params),
      withCredentials: true,
    })
  }
}
