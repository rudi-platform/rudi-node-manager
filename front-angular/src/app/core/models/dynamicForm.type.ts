export interface DynamicFormDesc {
  sections: DynamicSectionDesc[]
}

export interface DynamicSectionDesc {
  name: string
  label: string
  fields: DynamicFieldDesc[]
}

export type DynamicFieldType =
  | 'STRING'
  | 'TEXTAREA'
  | 'INTEGER'
  | 'FLOAT'
  | 'DATE'
  | 'DATETIME'
  | 'BOOLEAN'
  | 'ENUM'
  | 'DICTIONARY_STRING'
  | 'DICTIONARY_TEXTAREA'
  | 'DICTIONARY_TEXTAREA_RICH'
  | 'FILE'
  | 'MEDIA'
  | 'MAP'

export type DynamicValidatorType =
  | 'REQUIRED'
  | 'MIN_LENGTH'
  | 'MAX_LENGTH'
  | 'MIN'
  | 'MAX'
  | 'MULTI'
  | 'ENDPOINT'
  | 'MAX_FILE_SIZE'
  | 'MEDIA_CONFIG'
  | 'CONDITION'
  | 'MAX_DATE_FIELD'

export interface DynamicConditionValue {
  field: string
  equals: unknown
}

export interface DynamicEndpointValue {
  endpoint: string
  key?: string
  idKey?: string
  nameKey?: string
}

export interface DynamicMediaValue {
  media_type: string
}

export interface DynamicValidatorDesc {
  type: DynamicValidatorType
  value?: string | number | boolean | DynamicEndpointValue | DynamicMediaValue | DynamicConditionValue
}

export interface DynamicFieldDesc {
  type: DynamicFieldType
  name: string
  label: string
  placeholder?: string
  help?: string
  readOnly: boolean
  validators: DynamicValidatorDesc[]
}

export interface MediaChecksum {
  algo: string
  hash: string
}

export interface MediaConnectorParameter {
  key: string
  value: unknown
  type?: string
}

export interface MediaValue {
  media_type: string
  media_id: string
  media_name: string
  media_dates?: { created: string; updated: string }
  connector: {
    url: string
    interface_contract: string
    connector_parameters?: MediaConnectorParameter[]
  }
  connector_parameters?: { key: string; value: string }[]
  file_type?: string
  file_size?: number
  file_storage_status?: string
  checksum: MediaChecksum
}

/** Reply of the Manager once a media file is uploaded and committed */
export interface MediaUploadResult {
  status: string
  media_id: string
  commit_id?: string
  metadata_list?: string[]
  file_size: number
  checksum: MediaChecksum
}

export interface GeoJsonFeature {
  type: 'Feature'
  geometry: {
    type: string
    coordinates: unknown
  }
}

export interface MapBoundingBox {
  west_longitude: number
  east_longitude: number
  north_latitude: number
  south_latitude: number
}

export interface MapValue {
  bounding_box?: MapBoundingBox
  geographic_distribution: GeoJsonFeature
  projection: string
}
