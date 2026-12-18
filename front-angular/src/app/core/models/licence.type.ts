export interface Licence {
  concept_id: string
  concept_code: string
  concept_uri: string
  pref_label: LicenceLabel[]
  of_scheme: LicenceScheme
  concept_role: string
  broader_concepts: LicenceScheme[]
}

export interface LicenceLabel {
  lang: string
  text: string
}

export interface LicenceScheme {
  _id: string
  scheme_id: string
  scheme_code: string
}
