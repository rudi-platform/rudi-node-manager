import { Routes } from '@angular/router'

export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./features/metadata/metadata.routes').then((m) => m.metadataRoutes),
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.authRoutes),
  },
  {
    path: 'users',
    loadChildren: () => import('./features/users/users.routes').then((m) => m.usersRoutes),
  },
  {
    path: 'producers',
    loadChildren: () => import('./features/producers/producers.routes').then((m) => m.producersRoutes),
  },
  {
    path: 'licences',
    loadChildren: () => import('./features/licences/licences.routes').then((m) => m.licencesRoutes),
  },
  {
    path: 'reports',
    loadChildren: () => import('./features/reports/reports.routes').then((m) => m.reportsRoutes),
  },
  {
    path: 'contacts',
    loadChildren: () => import('./features/contacts/contacts.routes').then((m) => m.contactsRoutes),
  },
  {
    path: '**',
    redirectTo: '',
  },
]
