export enum Role {
  SUPERADMIN = 'SuperAdmin',
  ADMIN = 'Admin',
  EDITEUR = 'Editeur',
  LECTEUR = 'Lecteur',
}

export const ASSIGNABLE_ROLES: Role[] = [Role.ADMIN, Role.EDITEUR, Role.LECTEUR]

export interface User {
  id: string
  username: string
  email: string
  roles: Role[] | null
}

export type ConnectedUser = Pick<User, 'username' | 'roles'>
