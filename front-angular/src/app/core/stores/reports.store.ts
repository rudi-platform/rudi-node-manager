import { inject } from '@angular/core'
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import { tapResponse } from '@ngrx/operators'
import { pipe, switchMap } from 'rxjs'
import { Report } from '@/app/core/models/report.type'
import { ReportsService, ReportQueryParams, REPORTS_PAGE_SIZE } from '@/app/core/services/reports.service'

interface ReportsState {
  reports: Report[]
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
}

const initialState: ReportsState = {
  reports: [],
  loading: false,
  loadingMore: false,
  hasMore: false,
}

export const ReportsStore = signalStore(
  withState<ReportsState>(initialState),

  withMethods((store, reportsService = inject(ReportsService)) => ({
    fetchReports: rxMethod<{ params?: ReportQueryParams; append?: boolean }>(
      pipe(
        switchMap(({ params, append }) => {
          patchState(store, append ? { loadingMore: true } : { loading: true })
          return reportsService.getReports(params).pipe(
            tapResponse({
              next: (newReports) => {
                const hasMore = newReports.length >= (params?.limit ?? REPORTS_PAGE_SIZE)
                const reports = append ? [...store.reports(), ...newReports] : newReports
                patchState(store, { reports, hasMore, loading: false, loadingMore: false })
              },
              error: () => patchState(store, { loading: false, loadingMore: false }),
            })
          )
        })
      )
    ),
  }))
)
