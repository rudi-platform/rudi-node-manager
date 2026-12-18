import { Component, EventEmitter, Input, Output } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatSelectModule } from '@angular/material/select'
import { TranslateModule } from '@ngx-translate/core'

export interface SelectOption {
  value: string
  label: string
  description?: string
}

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatSelectModule, TranslateModule],
  templateUrl: './select.component.html',
  styleUrl: './select.component.scss',
})
export class SelectComponent {
  @Input() model: string[] = []
  @Output() modelChange = new EventEmitter<string[]>()

  @Input() label: string | null = null
  @Input() placeholder: string = ''
  @Input() options: SelectOption[] = []
  @Input() required: boolean = false
  @Input() multiple: boolean = true

  get selectModel(): string | string[] {
    return this.multiple ? this.model : (this.model[0] ?? null)
  }

  onModelChange(value: string | string[]) {
    let next: string[]
    if (Array.isArray(value)) next = value
    else next = value ? [value] : []
    this.model = next
    this.modelChange.emit(next)
  }

  get triggerText(): string {
    if (!this.model.length) return ''
    return this.model.map((val) => this.options.find((o) => o.value === val)?.label ?? val).join(', ')
  }
}
