import { Routes } from '@angular/router'
import { AuthGuard, NoAuthGuard } from '@/app/core/auth/auth.guard'

export const authRoutes: Routes = [
  {
    path: 'login',
    title: 'Connexion',
    canActivate: [NoAuthGuard],
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    title: 'Inscription',
    canActivate: [NoAuthGuard],
    loadComponent: () => import('./pages/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'change-password',
    title: 'Changer de mot de passe',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./pages/change-password/change-password.component').then((m) => m.ChangePasswordComponent),
  },
]
