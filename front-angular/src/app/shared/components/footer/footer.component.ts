import { Component } from '@angular/core'
import { MatIconModule } from '@angular/material/icon'
import { MatMenuModule } from '@angular/material/menu'
import { RouterModule } from '@angular/router'
import { TranslateModule } from '@ngx-translate/core'
import { ConfService } from '@/app/core/services/conf.service'

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [MatIconModule, MatMenuModule, TranslateModule, RouterModule],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  constructor(protected readonly confService: ConfService) {}
}
