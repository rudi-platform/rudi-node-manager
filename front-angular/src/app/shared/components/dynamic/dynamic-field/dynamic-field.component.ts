import {
  DynamicFieldDesc,
  DynamicMediaValue,
  DynamicValidatorDesc,
  DynamicValidatorType,
  MapValue,
  MediaValue,
} from '@/app/core/models/dynamicForm.type'
import { Component, EventEmitter, Input, Output } from '@angular/core'
import { FieldBaseDirective } from './field-base.directive'
import { MatIcon } from '@angular/material/icon'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatSelectModule } from '@angular/material/select'
import { MatTooltipModule } from '@angular/material/tooltip'
import { TranslateModule } from '@ngx-translate/core'
import { DictionaryComponent } from './dictionary/dictionary.component'
import { MapComponent } from './map/map.component'
import { MediaComponent } from './media/media.component'
import { FileComponent } from './file/file.component'
import { FileSizePipe } from '@/app/shared/pipes/file-size.pipe'

@Component({
  selector: 'app-dynamic-field',
  imports: [
    FieldBaseDirective,
    MatIcon,
    MatFormFieldModule,
    MatSelectModule,
    TranslateModule,
    MatTooltipModule,
    DictionaryComponent,
    MapComponent,
    MediaComponent,
    FileComponent,
    FileSizePipe,
  ],
  templateUrl: './dynamic-field.component.html',
  styleUrl: './dynamic-field.component.scss',
})
export class DynamicFieldComponent {
  @Input({ required: true }) field!: DynamicFieldDesc
  @Input() value: unknown = ''

  @Input() options: { value: string; label: string }[] = []
  @Input() rawData: unknown = null
  @Input() visible: boolean = true
  @Input() error?: string
  @Output() valueChange = new EventEmitter<unknown>()

  isFullWidth(): boolean {
    return (
      this.field.type === 'DICTIONARY_TEXTAREA' ||
      this.field.type === 'DICTIONARY_TEXTAREA_RICH' ||
      this.field.type === 'FILE' ||
      this.field.type === 'MEDIA' ||
      this.field.type === 'MAP'
    )
  }

  preventDecimal(event: KeyboardEvent): void {
    if (['.', ',', 'e', 'E'].includes(event.key)) event.preventDefault()
  }

  // Validators
  getValidator(type: DynamicValidatorType): DynamicValidatorDesc | null {
    return this.field.validators.find((v) => v.type === type) ?? null
  }

  isRequired(): boolean {
    return this.getValidator('REQUIRED') !== null
  }

  getMinLength(): number | null {
    const v = this.getValidator('MIN_LENGTH')
    return v ? Number(v.value) : null
  }

  getMaxLength(): number | null {
    const v = this.getValidator('MAX_LENGTH')
    return v ? Number(v.value) : null
  }

  getMin(): number | null {
    const v = this.getValidator('MIN')
    return v ? Number(v.value) : null
  }

  getMax(): number | null {
    const v = this.getValidator('MAX')
    return v ? Number(v.value) : null
  }

  isMulti(): boolean {
    return this.getValidator('MULTI') !== null
  }

  getMaxFileSize(): number | null {
    const v = this.getValidator('MAX_FILE_SIZE')
    return v ? Number(v.value) : null
  }

  // Enum
  get enumValue(): string[] {
    if (Array.isArray(this.value)) return this.value as string[]
    if (this.value) return [this.value as string]
    return []
  }

  get enumTriggerText(): string {
    const selected = this.enumValue
    if (!selected.length) return ''
    return selected.map((val) => this.options.find((o) => o.value === val)?.label ?? val).join(', ')
  }

  onEnumChange(selected: string[] | string): void {
    this.value = selected
    this.valueChange.emit(selected)
  }

  onBooleanChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked
    this.value = checked
    this.valueChange.emit(checked)
  }

  // Dictionary
  get dictEntries(): { lang: string; text: string; html?: string }[] {
    return Array.isArray(this.value) ? (this.value as { lang: string; text: string; html?: string }[]) : []
  }

  onDictChange(entries: { lang: string; text: string; html?: string }[]): void {
    this.value = entries
    this.valueChange.emit(entries)
  }

  // File
  get acceptedExtensions(): string {
    return this.options.map((o) => o.label).join('\n')
  }

  get fileValues(): unknown[] {
    return Array.isArray(this.value) ? (this.value as unknown[]) : []
  }

  onFileChange(files: unknown[]): void {
    this.value = files
    this.valueChange.emit(files)
  }

  // Media
  get mediaValues(): MediaValue[] {
    return Array.isArray(this.value) ? (this.value as MediaValue[]) : []
  }

  get mediaType(): string {
    const conf = this.getValidator('MEDIA_CONFIG')?.value as DynamicMediaValue | undefined
    return conf?.media_type ?? ''
  }

  onMediaChange(values: MediaValue[]): void {
    this.value = values
    this.valueChange.emit(values)
  }

  // Map
  get mapValue(): MapValue | undefined {
    return this.value ? (this.value as MapValue) : undefined
  }

  onMapChange(value: MapValue | undefined): void {
    this.value = value
    this.valueChange.emit(value)
  }
}
