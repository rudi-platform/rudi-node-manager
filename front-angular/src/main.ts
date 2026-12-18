/// <reference types="@angular/localize" />

import { APP_BASE_HREF } from '@angular/common'
import { mergeApplicationConfig, Provider } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { appConfig } from '@/app/app.config'
import { AppComponent } from '@/app/app.component'
import { setApiBasePath } from '@/app/core/constantes/API_ENDPOINTS'
import { APP_CONF, fetchAppConf } from '@/app/core/services/conf.service'

async function bootstrap() {
  // The Manager conf gives the public paths built from the INI prefixes: it is needed before the app starts
  const conf = await fetchAppConf()
  setApiBasePath(conf?.backPath)

  const confProviders: Provider[] = [{ provide: APP_CONF, useValue: conf }]
  // Router base = public front path: same URLs in prod (<base href> rewritten by the Manager) and with `ng serve`
  if (conf?.frontPath) confProviders.push({ provide: APP_BASE_HREF, useValue: conf.frontPath })

  await bootstrapApplication(AppComponent, mergeApplicationConfig(appConfig, { providers: confProviders }))
}

bootstrap().catch((err) => console.error(err))
