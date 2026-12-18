export interface Organization {
  organization_id: string
  organization_name: string
  organization_caption?: string
  organization_summary?: string
  organization_address?: string
  organization_coordinates?: OrganizationCoordinates
  organization_image?: string
  organization_url?: string
  organization_email?: string
  organization_phone?: string
  /** Message for the RUDI teams, only sent to the Portal along with an update request */
  organization_update_message?: string
  linked_producer_status?: LinkedProducerStatus
  organization_status?: OrganizationStatus
}

export enum OrganizationStatus {
  'NULL' = 'NULL',
  'DRAFT' = 'DRAFT',
  'IN_PROGRESS' = 'IN_PROGRESS',
  'CANCELLED' = 'CANCELLED',
  'VALIDATED' = 'VALIDATED',
  'DISENGAGED' = 'DISENGAGED',
  'ARCHIVE_IN_PROGRESS' = 'ARCHIVE_IN_PROGRESS',
  'UPDATE_IN_PROGRESS' = 'UPDATE_IN_PROGRESS',
  'UPDATE_REFUSED' = 'UPDATE_REFUSED',
}

export interface OrganizationCoordinates {
  latitude: number
  longitude: number
}

export enum LinkedProducerStatus {
  'NULL' = 'NULL',
  'DRAFT' = 'DRAFT',
  'IN_PROGRESS' = 'IN_PROGRESS',
  'CANCELLED' = 'CANCELLED',
  'VALIDATED' = 'VALIDATED',
  'DISENGAGED' = 'DISENGAGED',
  'DETACH_IN_PROGRESS' = 'DETACH_IN_PROGRESS',
}

/**
 * When connected to the portal, an organization can only be edited if it is published
 * (or its last update was refused) and attached to this node.
 */
export const isOrganizationEditableOnPortal = (organization: Organization): boolean =>
  (organization.organization_status === OrganizationStatus.VALIDATED ||
    organization.organization_status === OrganizationStatus.UPDATE_REFUSED) &&
  organization.linked_producer_status === LinkedProducerStatus.VALIDATED
