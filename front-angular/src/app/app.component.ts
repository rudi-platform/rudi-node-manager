import { Component } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { HeaderComponent } from '@/app/shared/components/header/header.component'
import { FooterComponent } from '@/app/shared/components/footer/footer.component'
import { I18nService } from '@/app/core/i18n/i18n.service'
import { TranslateModule } from '@ngx-translate/core'
import { AuthService } from '@/app/core/auth/auth.service'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, TranslateModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  constructor(
    public auth: AuthService,
    private i18n: I18nService
  ) {}
}
