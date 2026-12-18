import { inject } from '@angular/core'
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import { tapResponse } from '@ngrx/operators'
import { pipe, switchMap } from 'rxjs'
import { DynamicFormDesc } from '@/app/core/models/dynamicForm.type'
import { DynamicFormService, CatalogQueryParams, METADATA_PAGE_SIZE } from '@/app/core/services/dynamic-form.service'

interface DynamicFormState {
  form: DynamicFormDesc | null
  records: Record<string, unknown>[]
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
}

const initialState: DynamicFormState = {
  form: null,
  records: [],
  loading: false,
  loadingMore: false,
  hasMore: false,
}

export const DynamicFormStore = signalStore(
  withState<DynamicFormState>(initialState),

  withMethods((store, dynamicFormService = inject(DynamicFormService)) => ({
    fetchForm: rxMethod<void>(
      pipe(
        switchMap(() => {
          patchState(store, { loading: true })
          return dynamicFormService.getForm().pipe(
            tapResponse({
              next: (form) => patchState(store, { form: form?.sections?.length ? form : null, loading: false }),
              error: () => patchState(store, { form: null, loading: false }),
            })
          )
        })
      )
    ),

    fetchRecords: rxMethod<{ params?: CatalogQueryParams; append?: boolean }>(
      pipe(
        switchMap(({ params, append }) => {
          patchState(store, append ? { loadingMore: true } : { loading: true })
          return dynamicFormService.getRecords(params).pipe(
            tapResponse({
              next: (newRecords) => {
                const hasMore = newRecords.length >= (params?.limit ?? METADATA_PAGE_SIZE)
                const records = append ? [...store.records(), ...newRecords] : newRecords
                patchState(store, { records, hasMore, loading: false, loadingMore: false })
              },
              error: () => patchState(store, { loading: false, loadingMore: false }),
            })
          )
        })
      )
    ),

    createRecord(record: Record<string, unknown>): ReturnType<DynamicFormService['createRecord']> {
      return dynamicFormService.createRecord(record)
    },

    updateRecord(record: Record<string, unknown>): ReturnType<DynamicFormService['updateRecord']> {
      return dynamicFormService.updateRecord(record)
    },

    deleteRecord(record: Record<string, unknown>): ReturnType<DynamicFormService['deleteRecord']> {
      return dynamicFormService.deleteRecord(record)
    },
  }))
)
