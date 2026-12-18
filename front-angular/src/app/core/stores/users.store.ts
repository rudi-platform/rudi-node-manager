import { inject } from '@angular/core'
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import { tapResponse } from '@ngrx/operators'
import { pipe, switchMap } from 'rxjs'
import { User } from '@/app/core/models/user.type'
import { UsersService } from '@/app/core/services/users.service'

interface UsersState {
  users: User[]
  loading: boolean
}

const initialState: UsersState = {
  users: [],
  loading: false,
}

export const UsersStore = signalStore(
  withState<UsersState>(initialState),

  withMethods((store, usersService = inject(UsersService)) => ({
    fetchUsers: rxMethod<void>(
      pipe(
        switchMap(() => {
          patchState(store, { loading: true })
          return usersService.getUsers().pipe(
            tapResponse({
              next: (users) => patchState(store, { users, loading: false }),
              error: () => patchState(store, { loading: false }),
            })
          )
        })
      )
    ),

    createUser(user: Omit<User, 'id'>): ReturnType<UsersService['createUser']> {
      return usersService.createUser(user)
    },

    updateUser(user: User): ReturnType<UsersService['updateUser']> {
      return usersService.updateUser(user)
    },

    deleteUser(user: User): ReturnType<UsersService['deleteUser']> {
      return usersService.deleteUser(user.id)
    },

    resetPassword(user: User): ReturnType<UsersService['resetPassword']> {
      return usersService.resetPassword(user.id)
    },
  }))
)
