import { Routes } from '@angular/router'
import { AuthGuard } from '@/app/core/auth/auth.guard'

export const metadataRoutes: Routes = [
  {
    path: '',
    title: 'Gestion des métadonnées',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/metadata/metadata.component').then((m) => m.MetadataComponent),
  },
  {
    path: 'metadata/form',
    title: 'Créer une métadonnée',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./components/metadata-form/metadata-form.component').then((m) => m.MetadataFormComponent),
  },
  {
    path: 'metadata/form/:id',
    title: 'Modifier une métadonnée',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./components/metadata-form/metadata-form.component').then((m) => m.MetadataFormComponent),
  },
]
