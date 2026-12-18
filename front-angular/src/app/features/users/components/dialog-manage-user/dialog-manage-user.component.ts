import { Component, Inject, inject, ViewChild } from '@angular/core'
import { ConfirmDialogData, DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog'
import { FormsModule, NgForm } from '@angular/forms'
import { FormInputComponent } from '@/app/shared/components/form/input/input.component'
import { ASSIGNABLE_ROLES, Role, User } from '@/app/core/models/user.type'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { UsersStore } from '@/app/core/stores/users.store'
import { SelectComponent, SelectOption } from '@/app/shared/components/form/select/select.component'

type Mode = 'add' | 'edit'

@Component({
  selector: 'app-dialog-manage-user',
  imports: [DialogComponent, FormsModule, FormInputComponent, TranslateModule, SelectComponent],
  providers: [UsersStore],
  templateUrl: './dialog-manage-user.component.html',
  styleUrl: './dialog-manage-user.component.scss',
})
export class DialogManageUserComponent {
  protected readonly store = inject(UsersStore)
  readonly availableRoles: Role[] = ASSIGNABLE_ROLES

  @ViewChild('userForm') userForm!: NgForm

  username: string = ''
  email: string = ''
  roles: Role[] = []
  dialogData!: ConfirmDialogData

  constructor(
    private readonly dialogRef: MatDialogRef<DialogManageUserComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: { user?: User; mode: Mode },
    private readonly snackBarService: SnackBarService,
    private readonly translate: TranslateService
  ) {
    if (this.data.mode === 'edit' && this.data.user) {
      this.username = this.data.user.username
      this.email = this.data.user.email
      this.roles = this.data.user.roles ?? []
    }

    this.dialogData = {
      title: this.translate.instant(
        this.data.mode === 'edit' ? 'users.dialog.manage.titleEdit' : 'users.dialog.manage.titleAdd'
      ),
      confirmText: this.translate.instant('common.actions.save'),
      cancelText: this.translate.instant('common.actions.cancel'),
      isDanger: false,
    }
  }

  snackbar(message: string, level: Level): void {
    this.snackBarService.openSnackBar({ message, level }, 3000)
  }

  handleConfirm() {
    if (this.userForm.invalid) {
      this.userForm.form.markAllAsTouched()
      return
    }

    const newUser = {
      id: this.data.user?.id,
      username: this.username,
      email: this.email,
      roles: this.roles,
    }

    const request = this.data.mode === 'edit' ? this.store.updateUser(newUser as User) : this.store.createUser(newUser)

    request.subscribe({
      next: () => {
        const key = this.data.mode === 'edit' ? 'users.feedback.saveSuccessEdited' : 'users.feedback.saveSuccessCreated'
        this.snackbar(this.translate.instant(key, { username: newUser.username }), Level.SUCCESS)
        this.dialogRef.close(true)
      },
      error: (err) => {
        console.error(err)
        this.snackbar(this.translate.instant('users.feedback.saveError'), Level.ERROR)
      },
    })
  }

  handleCancel() {
    this.dialogRef.close(false)
  }

  get roleOptions(): SelectOption[] {
    return this.availableRoles.map((role) => ({
      value: this.translate.instant(`users.roles.${role.toLowerCase()}.name`),
      label: this.translate.instant(`users.roles.${role.toLowerCase()}.name`),
      description: this.translate.instant(`users.roles.${role.toLowerCase()}.description`),
    }))
  }

  get rolesModel(): string[] {
    return this.roles as string[]
  }

  onRolesChange(value: string[]) {
    this.roles = value as Role[]
  }
}
