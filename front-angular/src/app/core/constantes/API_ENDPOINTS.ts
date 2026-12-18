const DEFAULT_BASE = '/manager/api'
const OAUTH2_ACTION_KEY = 'action'
const OAUTH2_ACTION_LOGIN = 'login'

/**
 * Builds the Manager backend endpoints from its public backend path.
 * @param BASE public backend path of the Manager (e.g. `/manager/api`), given by the conf (`backPath`)
 */
const buildApiEndpoints = (BASE: string) => ({
  // Relative URL resolved against the <base href> (set by the Manager): reaches the Manager whatever its prefix
  conf: 'conf',
  // Path relative to the Manager backend (e.g. endpoints given by the dynamic forms: `/catalog/enum`)
  back: (path: string) => `${BASE}/${path.replace(/^\/+/, '')}`,
  auth: {
    login: `${BASE}/front/login`,
    refresh: `${BASE}/oauth2/refresh-token`,
    logout: `${BASE}/front/logout`,
    register: `${BASE}/front/register`,
    userInfo: `${BASE}/front/user-info`,
    changePassword: `${BASE}/front/change-password`,
  },
  admin: {
    users: `${BASE}/secu/users`,
    userById: (id: string) => `${BASE}/secu/users/${id}`,
    resetPassword: (id: string) => `${BASE}/secu/users/${id}/reset-password`,
  },
  catalog: {
    contacts: `${BASE}/catalog/contacts`,
    licences: `${BASE}/catalog/licences`,
    reports: `${BASE}/catalog/reports`,
    organizations: `${BASE}/catalog/organizations`,
    organizationById: (id: string) => `${BASE}/catalog/organizations/${id}`,
    portalOrganizations: `${BASE}/catalog/portal/organizations`,
    portalOrganizationById: (id: string) => `${BASE}/catalog/portal/organizations/${id}`,
    portalOrganizationLogos: `${BASE}/catalog/portal/organizations/logos`,
    attachOrganization: (id: string) => `${BASE}/catalog/portal/attach/organizations/${id}`,
    detachOrganization: (id: string) => `${BASE}/catalog/portal/detach/organizations/${id}`,
    objectList: (objectType: string) => `${BASE}/catalog/${objectType}`,
    objectSearch: (objectType: string) => `${BASE}/catalog/${objectType}/search`,
    objectById: (objectType: string, id: string) => `${BASE}/catalog/${objectType}/${id}`,
  },
  storage: {
    organizationImage: `${BASE}/storage/organization-image`,
    mediaUpload: (mediaId: string) => `${BASE}/storage/upload/${mediaId}`,
  },
  open: {
    dynamicMetadata: `${BASE}/open/dynamic-metadata`,
    interfaceContract: `${BASE}/open/interface-contract`,
  },
  oauth2: {
    authenticators: `${BASE}/oauth2/authenticators`,
    authenticateThroughAuthenticator: (authenticatorName: string, action: string = OAUTH2_ACTION_LOGIN) =>
      `${BASE}/oauth2/authenticators/${authenticatorName}?${OAUTH2_ACTION_KEY}=${action}`,
    authenticatorIcon: (authenticatorName: string) => `${BASE}/oauth2/authenticators/icons/${authenticatorName}`,
  },
})

// Live binding: always read `API_ENDPOINTS.xxx` at call time (never copy it at module load)
export let API_ENDPOINTS = buildApiEndpoints(DEFAULT_BASE)

/**
 * Rebuilds the endpoints with the backend path exposed by the Manager conf.
 * @param backPath public backend path of the Manager (e.g. `/geo-data/api`)
 */
export const setApiBasePath = (backPath?: string | null): void => {
  API_ENDPOINTS = buildApiEndpoints(backPath ? backPath.replace(/\/+$/, '') : DEFAULT_BASE)
}
