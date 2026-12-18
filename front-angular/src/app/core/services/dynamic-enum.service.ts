import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, forkJoin, map, Observable, of, tap } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import {
  DynamicEndpointValue,
  DynamicFieldType,
  DynamicFormDesc,
  DynamicValidatorDesc,
} from '../models/dynamicForm.type'

export interface EnumOption {
  value: string
  label: string
}

@Injectable({ providedIn: 'root' })
export class DynamicEnumService {
  private readonly cache = new Map<string, Record<string, unknown>>()

  constructor(private readonly http: HttpClient) {}

  loadOptions(form: DynamicFormDesc): Observable<Map<string, EnumOption[]>> {
    const fields = this.extractEndpointFields(form)
    const endpoints = [...new Set(fields.map((f) => f.config.endpoint))]
    const uncached = endpoints.filter((ep) => !this.cache.has(ep))

    if (uncached.length === 0) {
      return of(this.buildResult(fields))
    }

    const requests: Record<string, Observable<Record<string, unknown>>> = {}
    for (const ep of uncached) {
      requests[ep] = this.http.get<Record<string, unknown>>(API_ENDPOINTS.back(ep), { withCredentials: true }).pipe(
        tap((data) => this.cache.set(ep, data)),
        catchError(() => of({} as Record<string, unknown>))
      )
    }

    return forkJoin(requests).pipe(map(() => this.buildResult(fields)))
  }

  private parseEndpoint(v: DynamicValidatorDesc['value']): DynamicEndpointValue | null {
    if (!v || typeof v !== 'object') return null
    if (!('endpoint' in v)) return null
    return v as DynamicEndpointValue
  }

  private extractEndpointFields(
    form: DynamicFormDesc
  ): { fieldName: string; fieldType: DynamicFieldType; config: DynamicEndpointValue }[] {
    const result: { fieldName: string; fieldType: DynamicFieldType; config: DynamicEndpointValue }[] = []
    for (const section of form.sections) {
      for (const field of section.fields) {
        const v = field.validators.find((v) => v.type === 'ENDPOINT')
        if (v) {
          const config = this.parseEndpoint(v.value)
          if (config) result.push({ fieldName: field.name, fieldType: field.type, config })
        }
      }
    }
    return result
  }

  private buildResult(
    fields: { fieldName: string; fieldType: DynamicFieldType; config: DynamicEndpointValue }[]
  ): Map<string, EnumOption[]> {
    const result = new Map<string, EnumOption[]>()
    for (const { fieldName, fieldType, config } of fields) {
      if (fieldType === 'MEDIA') continue
      const data = this.cache.get(config.endpoint)
      if (!data) continue
      if (config.key) {
        result.set(fieldName, this.toOptions(data[config.key]))
      } else if (config.idKey && config.nameKey) {
        const arr = Array.isArray(data) ? data : (data['items'] ?? [])
        const idKey = config.idKey ?? ''
        const nameKey = config.nameKey ?? ''
        result.set(
          fieldName,
          (arr as Record<string, string>[]).map((item) => ({
            value: item[idKey] ?? '',
            label: item[nameKey] ?? '',
          }))
        )
      } else {
        result.set(fieldName, this.toOptions(data))
      }
    }
    return result
  }

  getRawItems(endpoint: string): Record<string, unknown>[] {
    const data = this.cache.get(endpoint)
    if (!data) return []
    return Array.isArray(data)
      ? (data as Record<string, unknown>[])
      : ((data['items'] as Record<string, unknown>[]) ?? [])
  }

  getRawData<T>(endpoint: string): T | null {
    return (this.cache.get(endpoint) as T) ?? null
  }

  private toOptions(raw: unknown): EnumOption[] {
    if (Array.isArray(raw)) {
      return raw.map((item) => ({ value: String(item), label: String(item) }))
    }
    if (raw && typeof raw === 'object') {
      return Object.entries(raw).map(([key, val]) => ({ value: key, label: String(val) }))
    }
    return []
  }
}
