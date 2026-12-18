import { Contact } from '@/app/core/models/contact.type'
import { ContactsService } from '@/app/core/services/contacts.service'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { ConfirmDialogData, DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { FormInputComponent } from '@/app/shared/components/form/input/input.component'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { Component, Inject, inject, ViewChild } from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog'
import { TranslateModule, TranslateService } from '@ngx-translate/core'

type Mode = 'add' | 'edit'

@Component({
  selector: 'app-dialog-manage-contact',
  imports: [DialogComponent, FormsModule, FormInputComponent, TranslateModule],
  templateUrl: './dialog-manage-contact.component.html',
  styleUrls: ['./dialog-manage-contact.component.scss'],
})
export class DialogManageContactComponent {
  private readonly contactsService = inject(ContactsService)

  @ViewChild('contactForm') contactForm!: NgForm

  name: string = ''
  email: string = ''
  dialogData!: ConfirmDialogData

  constructor(
    private readonly dialogRef: MatDialogRef<DialogManageContactComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: { contact?: Contact; mode: Mode },
    private readonly snackBarService: SnackBarService,
    private readonly translate: TranslateService
  ) {
    if (this.data.mode === 'edit' && this.data.contact) {
      this.name = this.data.contact.contact_name
      this.email = this.data.contact.email
    }

    this.dialogData = {
      title: this.translate.instant(
        this.data.mode === 'edit' ? 'contacts.dialog.manage.titleEdit' : 'contacts.dialog.manage.titleAdd'
      ),
      message: this.translate.instant('contacts.dialog.manage.helper'),
      confirmText: this.translate.instant('common.actions.save'),
      cancelText: this.translate.instant('common.actions.cancel'),
      isDanger: false,
    }
  }

  snackbar(message: string, level: Level): void {
    this.snackBarService.openSnackBar({ message, level }, 3000)
  }

  handleConfirm() {
    if (this.contactForm.invalid) {
      this.contactForm.form.markAllAsTouched()
      return
    }

    const newContact = {
      contact_id: this.data.contact?.contact_id ?? crypto.randomUUID(),
      contact_name: this.name,
      email: this.email,
    }

    const request =
      this.data.mode === 'edit'
        ? this.contactsService.updateContact(newContact as Contact)
        : this.contactsService.createContact(newContact as Contact)

    request.subscribe({
      next: () => {
        const key =
          this.data.mode === 'edit' ? 'contacts.feedback.saveSuccessEdited' : 'contacts.feedback.saveSuccessCreated'
        this.snackbar(this.translate.instant(key, { contact_name: newContact.contact_name }), Level.SUCCESS)
        this.dialogRef.close(true)
      },
      error: (err) => {
        console.error(err)
        this.snackbar(this.translate.instant('contacts.feedback.saveError'), Level.ERROR)
      },
    })
  }

  handleCancel() {
    this.dialogRef.close(false)
  }
}
