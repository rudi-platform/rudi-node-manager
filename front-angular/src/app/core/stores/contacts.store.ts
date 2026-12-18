import { inject } from '@angular/core'
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import { tapResponse } from '@ngrx/operators'
import { pipe, switchMap } from 'rxjs'
import { Contact } from '@/app/core/models/contact.type'
import { ContactQueryParams, CONTACTS_PAGE_SIZE, ContactsService } from '@/app/core/services/contacts.service'

interface ContactsState {
  contacts: Contact[]
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
}

const initialState: ContactsState = {
  contacts: [],
  loading: false,
  loadingMore: false,
  hasMore: false,
}

export const ContactsStore = signalStore(
  withState<ContactsState>(initialState),

  withMethods((store, contactsService = inject(ContactsService)) => ({
    fetchContacts: rxMethod<{ params?: ContactQueryParams; append?: boolean }>(
      pipe(
        switchMap(({ params, append }) => {
          patchState(store, append ? { loadingMore: true } : { loading: true })
          return contactsService.getContacts(params).pipe(
            tapResponse({
              next: (newContacts) => {
                const hasMore = newContacts.length >= (params?.limit ?? CONTACTS_PAGE_SIZE)
                const contacts = append ? [...store.contacts(), ...newContacts] : newContacts
                patchState(store, { contacts, hasMore, loading: false, loadingMore: false })
              },
              error: () => patchState(store, { loading: false, loadingMore: false }),
            })
          )
        })
      )
    ),

    createContact(contact: Contact): ReturnType<ContactsService['createContact']> {
      return contactsService.createContact(contact)
    },

    updateContact(contact: Contact): ReturnType<ContactsService['updateContact']> {
      return contactsService.updateContact(contact)
    },

    deleteContact(contactId: string): ReturnType<ContactsService['deleteContact']> {
      return contactsService.deleteContact(contactId)
    },
  }))
)
