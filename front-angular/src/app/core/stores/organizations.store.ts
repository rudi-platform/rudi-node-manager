import { inject } from '@angular/core'
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import { tapResponse } from '@ngrx/operators'
import { catchError, EMPTY, map, Observable, pipe, switchMap, tap, throwError } from 'rxjs'
import { Organization } from '@/app/core/models/organization.type'
import { OrganizationsService } from '@/app/core/services/organizations.service'

export class OrganizationImageUploadError extends Error {
  constructor(override readonly cause: unknown) {
    super('Organization image upload failed')
  }
}

interface OrganizationsState {
  organizations: Organization[]
  loading: boolean
}

const initialState: OrganizationsState = {
  organizations: [],
  loading: false,
}

export const OrganizationsStore = signalStore(
  withState<OrganizationsState>(initialState),

  withMethods((store, organizationsService = inject(OrganizationsService)) => {
    // Uploads the image (if any) before sending the organization with the UUID of the uploaded image
    const withUploadedImage = (
      organization: Organization,
      image: File | null,
      send: (organization: Organization) => Observable<Organization>
    ): Observable<Organization> =>
      !image
        ? send(organization)
        : organizationsService.uploadOrganizationImage(image).pipe(
            catchError((err) => throwError(() => new OrganizationImageUploadError(err))),
            switchMap(({ media_id }) => send({ ...organization, organization_image: media_id }))
          )

    return {
      fetchOrganizations: rxMethod<void>(
        pipe(
          switchMap(() => {
            patchState(store, { loading: true })
            return organizationsService.getOrganizations().pipe(
              tapResponse({
                next: (organizations) => patchState(store, { organizations, loading: false }),
                error: () => patchState(store, { loading: false }),
              }),
              switchMap(() => organizationsService.syncOrganizationLogos().pipe(catchError(() => EMPTY))),
              tap((updatedOrganizations) => {
                if (updatedOrganizations.length === 0) return
                const updatedById = new Map(updatedOrganizations.map((org) => [org.organization_id, org]))
                patchState(store, {
                  organizations: store
                    .organizations()
                    .map((current) => updatedById.get(current.organization_id) ?? current),
                })
              })
            )
          })
        )
      ),

      refreshOrganization(organizationId: string): ReturnType<OrganizationsService['refreshOrganization']> {
        return organizationsService.refreshOrganization(organizationId).pipe(
          map((organization) => {
            patchState(store, {
              organizations: store
                .organizations()
                .map((current) => (current.organization_id === organizationId ? organization : current)),
            })
            return organization
          })
        )
      },

      getImageUrl(organization: Organization): string | null {
        return organizationsService.getImageUrl(organization)
      },

      createOrganization(
        organization: Organization,
        image: File | null = null
      ): ReturnType<OrganizationsService['createOrganization']> {
        return withUploadedImage(organization, image, (org) => organizationsService.createOrganization(org))
      },

      updateOrganization(
        organization: Organization,
        image: File | null = null
      ): ReturnType<OrganizationsService['updateOrganization']> {
        return withUploadedImage(organization, image, (org) => organizationsService.updateOrganization(org))
      },

      deleteOrganization(organization: Organization): ReturnType<OrganizationsService['deleteOrganization']> {
        return organizationsService.deleteOrganization(organization.organization_id)
      },

      attachOrganization(organization: Organization): ReturnType<OrganizationsService['attachOrganization']> {
        return organizationsService.attachOrganization(organization.organization_id)
      },

      detachOrganization(organization: Organization): ReturnType<OrganizationsService['detachOrganization']> {
        return organizationsService.detachOrganization(organization.organization_id)
      },
    }
  })
)
