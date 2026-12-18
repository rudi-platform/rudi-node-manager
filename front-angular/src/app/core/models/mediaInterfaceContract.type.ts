export enum interface_contract_code {
  DOWNLOAD = 'dwnl',
  GENERIC_DATA = 'gdata',
  TEMPORAL_BAR_CHART = 'tpbc',
  WFS = 'wfs',
  WMS = 'wms',
  WMTS = 'wmts',
  CUSTOM = 'custom',
  DOWNLOAD_TEMPORAL = 'dwnl_temporal',
  DOWNLOAD_SPACIAL = 'dwnl_spacial',
  DOWNLOAD_TEMPORAL_AND_SPACIAL = 'dwnl_temporal_spacial',
}

export enum interface_contract_type {
  STRING = 'String',
  BOOLEAN = 'Boolean',
  DATE = 'Date',
  NUMBER = 'Number',
  LONG = 'Long',
  FLOAT = 'Float',
  ENUM = 'Enum',
}

export type interface_contract = {
  [key in interface_contract_code]: {
    parameterDefaults: {
      key: string
      type: interface_contract_type
      usage: string
      required: boolean
      isMultiple: boolean
      values: string[]
    }[]
    allowCustomFields: boolean
  }
}

export type MediaParamItem = {
  key: string
  value: string
  isDefault: boolean
  isMultiple?: boolean
  required?: boolean
  usage?: string
  contractType?: interface_contract_type
  enumOptions?: { value: string; label: string }[]
}
