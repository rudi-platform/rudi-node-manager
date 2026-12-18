export interface AppConf {
  appTag: string
  gitHash: string
  catalogPubUrl: string
  storagePubUrl: string
  frontPath: string
  backPath: string
  managerPath: string
  hostUrl: string
  portalConnected: boolean
  themeLabels: Record<string, string>
  isNativeAuthEnabled: boolean
  organizationImage: {
    types: string[]
    maxSize: number
  }
}
