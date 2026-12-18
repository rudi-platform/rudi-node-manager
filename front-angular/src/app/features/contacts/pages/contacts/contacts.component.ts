import { Component, computed, effect, inject, signal } from '@angular/core'
import { MatIconModule } from '@angular/material/icon'
import { MatDialog } from '@angular/material/dialog'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { ContactsStore } from '@/app/core/stores/contacts.store'
import { CONTACTS_PAGE_SIZE, ContactSortField, SortDirection } from '@/app/core/services/contacts.service'
import { Contact } from '@/app/core/models/contact.type'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { DialogManageContactComponent } from '../../components/dialog-manage-contact/dialog-manage-contact.component'

@Component({
  selector: 'app-contacts',
  imports: [MatIconModule, TranslateModule, ButtonComponent],
  providers: [ContactsStore],
  templateUrl: './contacts.component.html',
  styleUrl: './contacts.component.scss',
})
export class ContactsComponent {
  protected readonly store = inject(ContactsStore)

  readonly sortField = signal<ContactSortField>('contact_name')
  readonly sortDirection = signal<SortDirection>('desc')
  readonly limit = signal(CONTACTS_PAGE_SIZE)
  readonly offset = signal(0)

  constructor(
    private dialog: MatDialog,
    private readonly snackBarService: SnackBarService,
    private translate: TranslateService
  ) {
    effect(
      () => {
        const params = { sort_by: this.sortField(), sort_dir: this.sortDirection(), limit: this.limit() }
        this.offset.set(0)
        this.store.fetchContacts({ params: { ...params, offset: 0 }, append: false })
      },
      { allowSignalWrites: true }
    )
  }

  snackbar(message: string, level: Level): void {
    this.snackBarService.openSnackBar({ message, level }, 3000)
  }

  readonly arrowDirection = computed(() => (this.sortDirection() === 'asc' ? 'north' : 'south'))

  toggleSort(field: ContactSortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      this.sortField.set(field)
      this.sortDirection.set('asc')
    }
  }

  loadMore(): void {
    const newOffset = this.offset() + this.limit()
    this.offset.set(newOffset)
    this.store.fetchContacts({
      params: {
        sort_by: this.sortField(),
        sort_dir: this.sortDirection(),
        limit: this.limit(),
        offset: newOffset,
      },
      append: true,
    })
  }

  private refreshContacts(): void {
    this.store.fetchContacts({
      params: { sort_by: this.sortField(), sort_dir: this.sortDirection(), limit: this.limit(), offset: 0 },
      append: false,
    })
  }

  // Delete Contact
  deleteContact(contact: Contact): void {
    this.store.deleteContact(contact.contact_id).subscribe({
      next: () => {
        this.refreshContacts()
        this.snackbar(
          this.translate.instant('contacts.feedback.deleteSuccess', { contactName: contact.contact_name }),
          Level.SUCCESS
        )
      },
      error: (err) => {
        console.error(err)
        this.snackbar(this.translate.instant('contacts.feedback.deleteError'), Level.ERROR)
      },
    })
  }

  openDeleteContactDialog(contact: Contact) {
    const dialogRef = this.dialog.open(DialogComponent, {
      data: {
        title: this.translate.instant('contacts.dialog.delete.title'),
        message: this.translate.instant('contacts.dialog.delete.message', { contactName: contact.contact_name }),
        confirmText: this.translate.instant('common.actions.delete'),
        cancelText: this.translate.instant('common.actions.cancel'),
        isDanger: true,
      },
    })

    dialogRef.afterClosed().subscribe((runAction: boolean) => {
      if (runAction) {
        this.deleteContact(contact)
      }
    })
  }

  // Edit Contact
  openEditContactDialog(contact: Contact) {
    const dialogRef = this.dialog.open(DialogManageContactComponent, {
      data: { contact, mode: 'edit' },
    })

    dialogRef.afterClosed().subscribe((runAction: boolean) => {
      if (runAction) {
        this.refreshContacts()
      }
    })
  }

  // Add Contact
  openAddContactDialog() {
    const dialogRef = this.dialog.open(DialogManageContactComponent, {
      data: { mode: 'add' },
    })

    dialogRef.afterClosed().subscribe((runAction: boolean) => {
      if (runAction) {
        this.refreshContacts()
      }
    })
  }
}
