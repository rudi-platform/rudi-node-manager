import { provideHttpClient, withInterceptors } from '@angular/common/http'
import { ApplicationConfig, provideZoneChangeDetection, importProvidersFrom } from '@angular/core'
import { provideRouter } from '@angular/router'
import { routes } from '@/app/app.routes'
import { provideAnimations } from '@angular/platform-browser/animations'

import { TranslateModule } from '@ngx-translate/core'
import { provideTranslateHttpLoader, TranslateHttpLoader } from '@ngx-translate/http-loader'
import { AuthInterceptor } from '@/app/core/auth/auth.interceptor'

export function HttpLoaderFactory() {
  return new TranslateHttpLoader()
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideAnimations(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([AuthInterceptor])),
    importProvidersFrom(
      TranslateModule.forRoot({
        loader: provideTranslateHttpLoader({
          prefix: './assets/i18n/',
          suffix: '.json',
        }),
      })
    ),
  ],
}
