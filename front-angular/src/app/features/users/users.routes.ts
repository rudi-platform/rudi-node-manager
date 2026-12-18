import { Routes } from '@angular/router'
import { AuthGuard } from '@/app/core/auth/auth.guard'

export const usersRoutes: Routes = [
  {
    path: '',
    title: 'Gestion des utilisateurs',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/users/users.component').then((m) => m.UsersComponent),
  },
]
