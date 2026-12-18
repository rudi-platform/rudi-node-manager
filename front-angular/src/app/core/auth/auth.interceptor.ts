import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http'
import { inject } from '@angular/core'
import { Router } from '@angular/router'
import { BehaviorSubject, catchError, filter, finalize, Observable, switchMap, take, throwError } from 'rxjs'
import { AccountService } from '@/app/core/services/account.service'
import { AuthService } from '@/app/core/auth/auth.service'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'

// Evaluated per request: the endpoints depend on the backend path loaded from the conf
const getNoRefreshUrls = () => [
  API_ENDPOINTS.conf,
  API_ENDPOINTS.auth.login,
  API_ENDPOINTS.auth.logout,
  API_ENDPOINTS.auth.register,
  API_ENDPOINTS.auth.changePassword,
  API_ENDPOINTS.auth.refresh,
]

const refreshIsRunning = new BehaviorSubject<boolean>(false)

export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService)
  const account = inject(AccountService)
  const router = inject(Router)
  const request = req.clone({
    withCredentials: true,
  })

  if (getNoRefreshUrls().some((url) => request.url.startsWith(url))) {
    return next(request)
  }

  const waitForRefresh = () => {
    return refreshIsRunning.pipe(
      filter((isRunning) => !isRunning),
      take(1)
    )
  }

  const refreshSession = () => {
    refreshIsRunning.next(true)
    return account.refresh().pipe(
      catchError((err: unknown) => {
        auth.logout()
        void router.navigate(['/auth/login'])
        return throwError(() => err)
      }),
      finalize(() => refreshIsRunning.next(false))
    )
  }

  const sendAfterRefresh = () => {
    const refreshed: Observable<unknown> = refreshIsRunning.value ? waitForRefresh() : refreshSession()
    return refreshed.pipe(switchMap(() => next(request)))
  }

  if (refreshIsRunning.value) {
    return sendAfterRefresh()
  }

  return next(request).pipe(
    catchError((err: unknown) => {
      const expired = err instanceof HttpErrorResponse && err.status === 401 && !!auth.currentToken
      return expired ? sendAfterRefresh() : throwError(() => err)
    })
  )
}
