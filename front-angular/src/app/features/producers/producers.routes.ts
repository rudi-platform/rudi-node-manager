import { Routes } from '@angular/router'
import { AuthGuard } from '@/app/core/auth/auth.guard'

export const producersRoutes: Routes = [
  {
    path: '',
    title: 'Gestion des organisations',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/producers/producers.component').then((m) => m.ProducersComponent),
  },
]
