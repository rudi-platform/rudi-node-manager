import { Component, EventEmitter, Input, Output } from '@angular/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { FormsModule } from '@angular/forms'
import { TranslateModule } from '@ngx-translate/core'
import { EMAIL_PATTERN, PHONE_PATTERN, URL_PATTERN } from '@/app/core/constantes/FORM_PATTERNS'

type InputType = 'text' | 'email' | 'password' | 'url' | 'tel'

const TYPE_PATTERNS: Partial<Record<InputType, { pattern: string; errorKey: string }>> = {
  email: { pattern: EMAIL_PATTERN, errorKey: 'common.form.errorEmailPattern' },
  url: { pattern: URL_PATTERN, errorKey: 'common.form.errorUrlPattern' },
  tel: { pattern: PHONE_PATTERN, errorKey: 'common.form.errorPhonePattern' },
}

@Component({
  selector: 'app-form-input',
  standalone: true,
  imports: [ButtonComponent, FormsModule, TranslateModule],
  templateUrl: './input.component.html',
  styleUrl: './input.component.scss',
})
export class FormInputComponent {
  hidePassword: boolean = true

  @Input() model: string = ''
  @Output() modelChange = new EventEmitter<string>()

  @Input() label: string | null = null
  @Input() type: InputType = 'text'
  @Input() name!: string
  @Input() placeholder?: string
  @Input() autocomplete?: string
  @Input() required: boolean = false
  @Input() readonly: boolean = false

  onModelChange(value: string) {
    this.model = value
    this.modelChange.emit(value)
  }

  get pattern(): string {
    return TYPE_PATTERNS[this.type]?.pattern ?? ''
  }

  get patternErrorKey(): string {
    return TYPE_PATTERNS[this.type]?.errorKey ?? ''
  }

  get finalType(): string {
    if (this.type === 'password') {
      return this.hidePassword ? 'password' : 'text'
    }
    return this.type
  }

  get classContainer(): string {
    if (this.type === 'password') {
      return 'input-password'
    }
    return 'input-text'
  }
}
