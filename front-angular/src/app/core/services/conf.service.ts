import { Injectable, InjectionToken, inject } from '@angular/core'
import { BehaviorSubject } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { AppConf } from '@/app/core/models/app-conf.type'

/** Manager conf fetched before the app bootstrap (see `main.ts`) */
export const APP_CONF = new InjectionToken<AppConf | null>('APP_CONF')

/**
 * Fetches the Manager conf, which gives the public paths built from the INI prefixes.
 * Plain `fetch` is used because it is called before the Angular bootstrap.
 */
export async function fetchAppConf(): Promise<AppConf | null> {
  try {
    const res = await fetch(API_ENDPOINTS.conf, { credentials: 'same-origin' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as AppConf
  } catch (err) {
    console.error('Could not load the Manager conf:', err)
    return null
  }
}

@Injectable({ providedIn: 'root' })
export class ConfService {
  private readonly conf$ = new BehaviorSubject<AppConf | null>(inject(APP_CONF, { optional: true }) ?? null)

  get conf() {
    return this.conf$.asObservable()
  }

  get currentConf(): AppConf | null {
    return this.conf$.value
  }

  isPortalConnected(): boolean {
    return this.conf$.value?.portalConnected ?? false
  }

  getAppTag(): string | null {
    return this.conf$.value?.appTag || null
  }

  getGitHash(): string | null {
    return this.conf$.value?.gitHash || null
  }

  isNativeAuthEnabled(): boolean {
    return this.conf$.value?.isNativeAuthEnabled ?? true
  }
}
