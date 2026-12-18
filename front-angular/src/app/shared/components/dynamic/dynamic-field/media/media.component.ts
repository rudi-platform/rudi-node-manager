import {
  DynamicFieldDesc,
  DynamicFieldType,
  DynamicValidatorDesc,
  MediaValue,
} from '@/app/core/models/dynamicForm.type'
import {
  interface_contract,
  interface_contract_code,
  interface_contract_type,
  MediaParamItem,
} from '@/app/core/models/mediaInterfaceContract.type'
import { Component, EventEmitter, forwardRef, inject, Input, OnChanges, Output, SimpleChanges } from '@angular/core'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { MatIconModule } from '@angular/material/icon'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { DynamicFieldComponent } from '../dynamic-field.component'
import { defaultChecksum } from '@/app/core/constantes/MEDIA'

@Component({
  selector: 'app-media',
  imports: [forwardRef(() => DynamicFieldComponent), ButtonComponent, TranslateModule, MatIconModule],
  templateUrl: './media.component.html',
  styleUrl: './media.component.scss',
})
export class MediaComponent implements OnChanges {
  @Input() values: MediaValue[] = []
  @Input() readOnly = false
  @Input() multi = false
  @Input() placeholder?: string
  @Input() mediaType = ''
  @Input() interfaceContractData: interface_contract | null = null
  @Output() valueChange = new EventEmitter<MediaValue[]>()
  collapsedParams = new Set<string>()

  private readonly translate = inject(TranslateService)

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['values']) return
    const normalized = this.values.map((m) => this.initMediaParams(m))
    if (normalized.some((m, i) => m !== this.values[i])) this.emit(normalized)
  }

  readonly interfaceContractOptions: { value: string; label: string }[] = Object.values(interface_contract_code).map(
    (value) => ({ value, label: value })
  )

  nameSubField(placeholder?: string): DynamicFieldDesc {
    return {
      type: 'STRING',
      name: 'label',
      label: this.translate.instant('dynamicForm.media.nameLabel'),
      placeholder,
      readOnly: this.readOnly,
      validators: [{ type: 'REQUIRED' }],
    }
  }

  urlSubField(): DynamicFieldDesc {
    return {
      type: 'STRING',
      name: 'label',
      label: this.translate.instant('dynamicForm.media.urlLabel'),
      placeholder: this.translate.instant('dynamicForm.media.urlPlaceholder'),
      readOnly: this.readOnly,
      validators: [{ type: 'REQUIRED' }],
    }
  }

  contractSubField(): DynamicFieldDesc {
    return {
      type: 'ENUM',
      name: 'interface_contract',
      label: this.translate.instant('dynamicForm.media.contractLabel'),
      readOnly: this.readOnly,
      validators: [{ type: 'REQUIRED' }],
    }
  }

  mediaItemKeySubField(readOnly = this.readOnly): DynamicFieldDesc {
    return {
      type: 'STRING',
      name: 'key',
      label: this.translate.instant('dynamicForm.media.keyLabel'),
      help: this.translate.instant('dynamicForm.media.keyHelp'),
      readOnly,
      validators: [{ type: 'REQUIRED' }],
    }
  }

  mediaItemValueSubField(item: MediaParamItem, forceRequired = true): DynamicFieldDesc {
    const required = forceRequired || item.required
    const isMultipleString = item.isMultiple && item.contractType !== interface_contract_type.ENUM
    const help = isMultipleString
      ? [item.usage, this.translate.instant('dynamicForm.media.separatedByCommas')].filter(Boolean).join(' ')
      : (item.usage ?? this.translate.instant('dynamicForm.media.valueHelp'))
    const validators: DynamicValidatorDesc[] = required ? [{ type: 'REQUIRED' }] : []
    if (item.isMultiple && item.contractType === interface_contract_type.ENUM) validators.push({ type: 'MULTI' })
    return {
      type: this.contractTypeToFieldType(item.contractType),
      name: 'value',
      label: this.translate.instant('dynamicForm.media.valueLabel'),
      ...(help ? { help } : {}),
      readOnly: this.readOnly,
      validators,
    }
  }

  allowMediaCustomFields(i: number): boolean {
    const code = this.values[i]?.connector.interface_contract as interface_contract_code
    return this.interfaceContractData?.[code]?.allowCustomFields ?? false
  }

  getMediaItemsAt(i: number): MediaParamItem[] {
    const code = this.values[i]?.connector.interface_contract as interface_contract_code
    const defaults = this.interfaceContractData?.[code]?.parameterDefaults ?? []
    return this.currentMediaParams(i).map((item) => {
      const def = defaults.find((d) => d.key === item.key)
      const isEnum = def?.type === interface_contract_type.ENUM
      return {
        ...item,
        isDefault: !!def,
        ...(def
          ? { required: def.required, contractType: def.type, usage: def.usage, isMultiple: def.isMultiple }
          : {}),
        ...(isEnum ? { enumOptions: def.values.map((v) => ({ value: v, label: v })) } : {}),
      }
    })
  }

  mediaItemValueValue(item: Pick<MediaParamItem, 'value' | 'contractType' | 'isMultiple'>): string | string[] {
    if (item.isMultiple && item.contractType === interface_contract_type.ENUM) {
      return item.value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    }
    return item.value
  }

  addMedia(): void {
    const entry: MediaValue = {
      media_type: this.mediaType,
      media_id: crypto.randomUUID(),
      media_name: '',
      connector: { url: '', interface_contract: '' },
      checksum: defaultChecksum
    }
    this.emit([...this.values, entry])
  }

  removeMedia(i: number): void {
    this.emit(this.values.filter((_, idx) => idx !== i))
  }

  updateMedia(i: number, newVal: Partial<MediaValue>): void {
    this.emit(this.values.map((m, idx) => (idx === i ? { ...m, ...newVal } : m)))
  }

  updateMediaConnector(i: number, newVal: Partial<MediaValue['connector']>): void {
    this.updateMedia(i, { connector: { ...this.values[i].connector, ...newVal } })
  }

  onInterfaceContractChange(i: number, contract: string): void {
    const code = contract as interface_contract_code
    const config = this.interfaceContractData?.[code]
    const connector_parameters = config ? config.parameterDefaults.map((p) => ({ key: p.key, value: '' })) : []
    this.updateMedia(i, {
      connector: { ...this.values[i].connector, interface_contract: contract },
      connector_parameters,
    })
  }

  addMediaItem(i: number): void {
    this.collapsedParams.delete(this.values[i].media_id)
    this.updateMedia(i, { connector_parameters: [...this.currentMediaParams(i), { key: '', value: '' }] })
  }

  toggleParams(mediaId: string): void {
    if (this.collapsedParams.has(mediaId)) {
      this.collapsedParams.delete(mediaId)
    } else {
      this.collapsedParams.add(mediaId)
    }
  }

  removeMediaItem(i: number, j: number): void {
    this.updateMedia(i, { connector_parameters: this.currentMediaParams(i).filter((_, k) => k !== j) })
  }

  updateMediaItemField(i: number, j: number, field: 'key' | 'value', val: string | string[] | boolean): void {
    const strVal = Array.isArray(val) ? val.join(', ') : typeof val === 'boolean' ? String(val) : String(val ?? '')
    const connector_parameters = this.currentMediaParams(i).map((item, k) =>
      k === j ? { ...item, [field]: strVal } : item
    )
    this.updateMedia(i, { connector_parameters })
  }

  private initMediaParams(m: MediaValue): MediaValue {
    const code = m.connector.interface_contract as interface_contract_code
    const defaults = this.interfaceContractData?.[code]?.parameterDefaults ?? []
    if (defaults.length === 0) return m
    const existing = m.connector_parameters ?? []
    const defaultKeys = new Set(defaults.map((p) => p.key))
    const merged: { key: string; value: string }[] = []
    for (const p of defaults) {
      const matches = existing.filter((e) => e.key === p.key)
      if (matches.length > 0) {
        merged.push(...matches)
      } else {
        merged.push({ key: p.key, value: '' })
      }
    }
    const custom = existing.filter((e) => !defaultKeys.has(e.key))
    const all = [...merged, ...custom]
    if (JSON.stringify(all) === JSON.stringify(existing)) return m
    return { ...m, connector_parameters: all }
  }

  private emit(list: MediaValue[]): void {
    this.valueChange.emit(list)
  }

  private currentMediaParams(i: number): { key: string; value: string }[] {
    const code = this.values[i]?.connector.interface_contract as interface_contract_code
    const defaults = this.interfaceContractData?.[code]?.parameterDefaults ?? []
    return this.values[i]?.connector_parameters ?? defaults.map((p) => ({ key: p.key, value: '' }))
  }

  private contractTypeToFieldType(type?: interface_contract_type): DynamicFieldType {
    switch (type) {
      case interface_contract_type.STRING:
        return 'STRING'
      case interface_contract_type.BOOLEAN:
        return 'BOOLEAN'
      case interface_contract_type.DATE:
        return 'DATE'
      case interface_contract_type.NUMBER:
        return 'INTEGER'
      case interface_contract_type.LONG:
      case interface_contract_type.FLOAT:
        return 'FLOAT'
      case interface_contract_type.ENUM:
        return 'ENUM'
      default:
        return 'STRING'
    }
  }
}
