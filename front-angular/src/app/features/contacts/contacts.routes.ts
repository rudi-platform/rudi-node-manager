import { Routes } from '@angular/router'
import { AuthGuard } from '@/app/core/auth/auth.guard'

export const contactsRoutes: Routes = [
  {
    path: '',
    title: 'Gestion des contacts',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/contacts/contacts.component').then((m) => m.ContactsComponent),
  },
]
