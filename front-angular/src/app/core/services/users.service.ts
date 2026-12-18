import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_ENDPOINTS } from '@/app/core/constantes/API_ENDPOINTS'
import { User } from '../models/user.type'

@Injectable({ providedIn: 'root' })
export class UsersService {
  constructor(private http: HttpClient) {}

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(API_ENDPOINTS.admin.users, { withCredentials: true })
  }

  createUser(user: Omit<User, 'id'>): Observable<User> {
    return this.http.post<User>(API_ENDPOINTS.admin.users, user, { withCredentials: true })
  }

  updateUser(user: User): Observable<User> {
    return this.http.put<User>(API_ENDPOINTS.admin.users, user, { withCredentials: true })
  }

  deleteUser(userId: string): Observable<void> {
    return this.http.delete<void>(API_ENDPOINTS.admin.userById(userId), { withCredentials: true })
  }

  resetPassword(userId: string): Observable<void> {
    return this.http.put<void>(
      API_ENDPOINTS.admin.resetPassword(userId),
      {},
      {
        withCredentials: true,
        responseType: 'text' as 'json',
      }
    )
  }
}
