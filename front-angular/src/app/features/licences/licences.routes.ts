import { Routes } from '@angular/router'
import { AuthGuard } from '@/app/core/auth/auth.guard'

export const licencesRoutes: Routes = [
  {
    path: '',
    title: 'Gestion des licences',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/licences/licences.component').then((m) => m.LicencesComponent),
  },
]
