import { Injectable } from '@angular/core'
import { TranslateService } from '@ngx-translate/core'

@Injectable({ providedIn: 'root' })
export class I18nService {
  constructor(private translate: TranslateService) {
    this.translate.setFallbackLang('fr')
    this.translate.use('fr')
  }
}
