import { inject } from '@angular/core'
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import { tapResponse } from '@ngrx/operators'
import { pipe, switchMap } from 'rxjs'
import { Licence } from '@/app/core/models/licence.type'
import { LicencesService } from '@/app/core/services/licences.service'

interface LicencesState {
  licences: Licence[]
  loading: boolean
}

const initialState: LicencesState = {
  licences: [],
  loading: false,
}

export const LicencesStore = signalStore(
  withState<LicencesState>(initialState),

  withMethods((store, licencesService = inject(LicencesService)) => ({
    fetchLicences: rxMethod<void>(
      pipe(
        switchMap(() => {
          patchState(store, { loading: true })
          return licencesService.getLicences().pipe(
            tapResponse({
              next: (licences) => patchState(store, { licences, loading: false }),
              error: () => patchState(store, { loading: false }),
            })
          )
        })
      )
    ),
  }))
)
