import {
  DynamicConditionValue,
  DynamicFieldDesc,
  DynamicFormDesc,
  DynamicSectionDesc,
  MediaValue,
} from '@/app/core/models/dynamicForm.type'
import { interface_contract, interface_contract_code } from '@/app/core/models/mediaInterfaceContract.type'
import { DynamicEnumService } from '@/app/core/services/dynamic-enum.service'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { Component, inject, Input, OnInit, Output, EventEmitter } from '@angular/core'
import { MatDialog } from '@angular/material/dialog'
import { MatIcon } from '@angular/material/icon'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatSelectModule } from '@angular/material/select'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { DynamicFieldComponent } from '../dynamic-field/dynamic-field.component'
import { ButtonComponent } from '../../button/button.component'

@Component({
  selector: 'app-dynamic-form',
  imports: [MatIcon, MatFormFieldModule, MatSelectModule, TranslateModule, DynamicFieldComponent, ButtonComponent],
  templateUrl: './dynamic-form.component.html',
  styleUrl: './dynamic-form.component.scss',
})
export class DynamicFormComponent implements OnInit {
  private readonly enumService = inject(DynamicEnumService)
  private readonly dialog = inject(MatDialog)
  private readonly translateService = inject(TranslateService)
  private readonly snackBarService = inject(SnackBarService)

  @Input({ required: true }) form!: DynamicFormDesc
  @Input() loading: boolean = false
  @Output() formSubmit = new EventEmitter<Record<string, unknown>>()
  @Output() formReset = new EventEmitter<void>()
  @Input() formValues: Record<string, unknown> = {}
  @Output() formValuesChange = new EventEmitter<Record<string, unknown>>()
  @Input() displayTransform?: (values: Record<string, unknown>) => unknown
  collapsedSections = new Set<string>()
  fieldOptions: Partial<Record<string, { value: string; label: string }[]>> = {}
  fieldRawData: Partial<Record<string, unknown>> = {}
  fieldErrors: Record<string, string> = {}
  fieldFilter: 'all' | 'editable' | 'required' = 'editable'

  ngOnInit(): void {
    this.enumService.loadOptions(this.form).subscribe((optionsMap) => {
      const result: Record<string, { value: string; label: string }[]> = {}
      for (const [fieldName, options] of optionsMap) {
        result[fieldName] = options
      }
      this.fieldOptions = result
      const rawData: Partial<Record<string, unknown>> = {}
      for (const section of this.form.sections) {
        for (const field of section.fields) {
          if (field.type !== 'MEDIA') continue
          const endpoint = (field.validators.find((v) => v.type === 'ENDPOINT')?.value as { endpoint?: string })
            ?.endpoint
          if (endpoint) rawData[field.name] = this.enumService.getRawData(endpoint)
        }
      }
      this.fieldRawData = rawData
    })
  }

  setFieldValue(name: string, value: unknown): void {
    this.formValues = { ...this.formValues, [name]: value }
    this.formValuesChange.emit(this.formValues)
    if (this.fieldErrors[name]) {
      const next = { ...this.fieldErrors }
      delete next[name]
      this.fieldErrors = next
    }
  }

  submitForm(): void {
    if (!this.validate()) {
      this.collapsedSections.clear()
      this.scrollToFirstError()
      this.snackBarService.openSnackBar(
        { message: this.translateService.instant('dynamicForm.validator.error'), level: Level.ERROR },
        4000
      )
      return
    }
    this.formSubmit.emit(this.buildSubmitValues())
  }

  private buildSubmitValues(): Record<string, unknown> {
    const values: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(this.formValues)) {
      if (value === null || value === undefined || value === '') continue
      values[key] = value
    }
    for (const section of this.form.sections) {
      for (const field of section.fields) {
        if ((field.type === 'MEDIA' || field.type === 'FILE') && Array.isArray(values[field.name])) {
          values[field.name] = (values[field.name] as MediaValue[]).map((m) => this.filterMediaParams(m))
        }
      }
    }
    return values
  }

  private filterMediaParams(m: MediaValue): MediaValue {
    if (!m.connector_parameters) return m
    const filtered = m.connector_parameters.filter((entry) => entry.key.trim() !== '' && entry.value.trim() !== '')
    return { ...m, connector_parameters: filtered.length > 0 ? filtered : undefined }
  }

  private scrollToFirstError(): void {
    const firstErrorField = Object.keys(this.fieldErrors)[0]
    if (!firstErrorField) return
    const el = document.querySelector<HTMLElement>(`[data-field="${firstErrorField}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  private validate(): boolean {
    const errors: Record<string, string> = {}
    for (const section of this.form.sections) {
      for (const field of section.fields) {
        if (!this.isFieldVisible(field) || field.readOnly) continue
        const error = this.validateField(field, this.formValues[field.name])
        if (error) errors[field.name] = error
      }
    }
    this.fieldErrors = errors
    return Object.keys(errors).length === 0
  }

  private validateField(field: DynamicFieldDesc, value: unknown): string | null {
    for (const v of field.validators) {
      const error = this.checkValidator(v.type, v.value, value)
      if (error) return error
    }
    for (const v of field.validators) {
      if (v.type !== 'MAX_DATE_FIELD') continue
      const other = this.formValues[String(v.value)]
      if (value && other && String(value) >= String(other))
        return this.translateService.instant('dynamicForm.validator.dateNotBeforeField')
    }
    if ((field.type === 'MEDIA' || field.type === 'FILE') && Array.isArray(value) && value.length > 0) {
      const incomplete = (value as (File | Partial<MediaValue>)[]).some((item) => {
        if (item instanceof File) return false
        if (!item.media_name?.trim() || !item.connector?.url?.trim() || !item.connector?.interface_contract?.trim())
          return true
        const code = item.connector.interface_contract as interface_contract_code
        const defaults = (this.fieldRawData[field.name] as interface_contract | null)?.[code]?.parameterDefaults ?? []
        return !(item.connector_parameters ?? []).every((entry) => {
          if (!entry.key.trim()) return false
          const def = defaults.find((d) => d.key === entry.key)
          const valueRequired = def ? def.required === true : true
          return !valueRequired || !!entry.value.trim()
        })
      })
      if (incomplete) return this.translateService.instant('dynamicForm.validator.incompleteMedia')
    }
    return null
  }

  private checkValidator(type: string, constraint: unknown, value: unknown): string | null {
    switch (type) {
      case 'REQUIRED':
        return this.checkRequired(value)
      case 'MIN_LENGTH': {
        const min = Number(constraint)
        return this.valueLength(value) < min
          ? `${this.translateService.instant('dynamicForm.validator.minLength')} : ${min}`
          : null
      }
      case 'MAX_LENGTH': {
        const max = Number(constraint)
        return this.valueLength(value) > max
          ? `${this.translateService.instant('dynamicForm.validator.maxLength')} : ${max}`
          : null
      }
      case 'MIN': {
        if (value !== null && value !== undefined && value !== '' && Number(value) < Number(constraint))
          return `${this.translateService.instant('dynamicForm.validator.min')} : ${constraint}`
        return null
      }
      case 'MAX': {
        if (value !== null && value !== undefined && value !== '' && Number(value) > Number(constraint))
          return `${this.translateService.instant('dynamicForm.validator.max')} : ${constraint}`
        return null
      }
      default:
        return null
    }
  }

  private valueLength(value: unknown): number {
    if (typeof value === 'string' || Array.isArray(value)) return value.length
    return 0
  }

  private checkRequired(value: unknown): string | null {
    const empty = value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
    if (empty) return this.translateService.instant('dynamicForm.validator.required')
    if (
      Array.isArray(value) &&
      value.length > 0 &&
      typeof value[0] === 'object' &&
      value[0] !== null &&
      'lang' in value[0] &&
      'text' in value[0]
    ) {
      const hasEmptyText = (value as { lang: string; text: string }[]).some((e) => !e.text?.trim())
      if (hasEmptyText) return this.translateService.instant('dynamicForm.validator.emptyLang')
    }
    return null
  }

  reloadPage(): void {
    this.formReset.emit()
  }

  displayFormData(): void {
    const raw = this.buildSubmitValues()
    const data = this.displayTransform ? this.displayTransform(raw) : raw
    this.dialog.open(DialogComponent, {
      data: {
        title: this.translateService.instant('dynamicForm.display.title'),
        message: JSON.stringify(data, null, 2),
        cancelText: this.translateService.instant('common.actions.close'),
        isDanger: false,
        isJson: true,
      },
    })
  }

  isFieldVisible(field: DynamicFieldDesc): boolean {
    const condition = field.validators.find((v) => v.type === 'CONDITION')
    if (condition) {
      const cond = condition.value as DynamicConditionValue
      if (this.formValues[cond.field] !== cond.equals) return false
    }
    if (this.fieldFilter === 'editable') return !field.readOnly
    if (this.fieldFilter === 'required') return field.validators.some((v) => v.type === 'REQUIRED')
    return true
  }

  // Collapse
  collapseSection(name: string): void {
    if (this.collapsedSections.has(name)) {
      this.collapsedSections.delete(name)
    } else {
      this.collapsedSections.add(name)
    }
  }

  isSectionEmpty(section: DynamicSectionDesc): boolean {
    return section.fields.every((f) => !this.isFieldVisible(f))
  }
}
