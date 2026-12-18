import { Component, EventEmitter, Input, Output } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslateModule } from '@ngx-translate/core'

@Component({
  selector: 'app-textarea',
  standalone: true,
  imports: [FormsModule, TranslateModule],
  templateUrl: './textarea.component.html',
  styleUrl: './textarea.component.scss',
})
export class TextareaComponent {
  @Input() model: string = ''
  @Output() modelChange = new EventEmitter<string>()

  @Input() label: string | null = null
  @Input() name!: string
  @Input() placeholder?: string
  @Input() rows: number = 4
  @Input() required: boolean = false

  onModelChange(value: string) {
    this.model = value
    this.modelChange.emit(value)
  }
}
