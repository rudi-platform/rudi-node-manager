import { Routes } from '@angular/router'
import { AuthGuard } from '@/app/core/auth/auth.guard'

export const reportsRoutes: Routes = [
  {
    path: '',
    title: 'Gestion des rapports',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/reports/reports.component').then((m) => m.ReportsComponent),
  },
]
