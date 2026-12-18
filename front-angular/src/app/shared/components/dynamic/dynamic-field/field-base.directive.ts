import { DynamicFieldDesc } from '@/app/core/models/dynamicForm.type'
import { Directive, EventEmitter, HostBinding, HostListener, Input, Output, inject } from '@angular/core'
import { TranslateService } from '@ngx-translate/core'

@Directive({
  selector: '[appFieldBase]',
  standalone: true,
})
export class FieldBaseDirective {
  private translate = inject(TranslateService)

  @Input({ required: true, alias: 'appFieldBase' }) field!: DynamicFieldDesc
  @Input() value: unknown = ''
  @Output() valueChange = new EventEmitter<unknown>()

  @HostBinding('attr.id') get id() {
    return this.field.name
  }
  @HostBinding('attr.name') get name() {
    return this.field.name
  }
  @HostBinding('attr.placeholder') get placeholder() {
    return this.field.placeholder ?? this.translate.instant('dynamicForm.display.placeholder')
  }
  @HostBinding('required') get req() {
    return this.field.validators.some((v) => v.type === 'REQUIRED')
  }
  @HostBinding('attr.disabled') get disabled() {
    return this.field.readOnly ? '' : null
  }
  @HostBinding('class.field-item') readonly fieldItem = true
  @HostBinding('class.field-item-disabled') get fieldItemDisabled() {
    return this.field.readOnly
  }
  @HostBinding('class') get fieldTypeClass() {
    return `field-item-${this.field.type.toLowerCase()}`
  }
  @HostBinding('value') get hostValue() {
    return this.value ?? ''
  }

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value)
  }

  @HostListener('change', ['$event'])
  onChange(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value)
  }
}
