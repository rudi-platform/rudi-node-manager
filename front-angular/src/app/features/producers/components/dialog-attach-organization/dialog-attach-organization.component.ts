import { Component, ElementRef, Inject, inject } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { ConfirmDialogData, DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { Organization } from '@/app/core/models/organization.type'
import { OrganizationsService } from '@/app/core/services/organizations.service'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'

export interface AttachOrganizationDialogData {
  attachedOrganizationIds: string[]
}

@Component({
  selector: 'app-dialog-attach-organization',
  standalone: true,
  imports: [DialogComponent, ButtonComponent, FormsModule, TranslateModule],
  templateUrl: './dialog-attach-organization.component.html',
  styleUrl: './dialog-attach-organization.component.scss',
})
export class DialogAttachOrganizationComponent {
  private readonly organizationsService = inject(OrganizationsService)
  private readonly dialog = inject(MatDialog)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  dialogData: ConfirmDialogData
  searchId = ''
  searchName = ''
  results: Organization[] = []
  searched = false
  loading = false
  attachingId: string | null = null

  constructor(
    private readonly dialogRef: MatDialogRef<DialogAttachOrganizationComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) private readonly data: AttachOrganizationDialogData,
    private readonly snackBarService: SnackBarService,
    private readonly translate: TranslateService
  ) {
    this.dialogData = {
      title: this.translate.instant('organizations.dialog.attach.title'),
      cancelText: this.translate.instant('common.actions.close'),
      isDanger: false,
    }
  }

  search(): void {
    this.loading = true
    this.organizationsService
      .searchPortalOrganizations({ id: this.searchId.trim(), name: this.searchName.trim() })
      .subscribe({
        next: (organizations) => {
          const attached = new Set(this.data.attachedOrganizationIds)
          this.results = organizations.filter((org) => !attached.has(org.organization_id))
          this.searched = true
          this.loading = false
        },
        error: (err) => {
          console.error(err)
          this.loading = false
          this.snackbar(this.translate.instant('organizations.feedback.searchError'), Level.ERROR)
        },
      })
  }

  confirmAttach(organization: Organization): void {
    if (this.attachingId) {
      return
    }
    const pane = this.elementRef.nativeElement.closest('.cdk-overlay-pane') as HTMLElement | null
    if (pane) {
      pane.style.display = 'none'
    }
    this.dialog
      .open(DialogComponent, {
        data: {
          title: this.translate.instant('organizations.dialog.attach.title'),
          message: this.translate.instant('organizations.dialog.attach.message'),
          confirmText: this.translate.instant('common.actions.confirm'),
          cancelText: this.translate.instant('common.actions.cancel'),
          isDanger: false,
        },
      })
      .afterClosed()
      .subscribe((confirmed: boolean) => {
        if (pane) {
          pane.style.display = ''
        }
        if (confirmed) {
          this.attach(organization)
        }
      })
  }

  private attach(organization: Organization): void {
    if (this.attachingId) {
      return
    }
    this.attachingId = organization.organization_id
    this.organizationsService.attachOrganization(organization.organization_id).subscribe({
      next: () => {
        this.snackbar(
          this.translate.instant('organizations.feedback.attachSuccess', {
            organizationName: organization.organization_name,
          }),
          Level.SUCCESS
        )
        this.dialogRef.close(true)
      },
      error: (err) => {
        console.error(err)
        this.attachingId = null
        this.snackbar(
          this.translate.instant('organizations.feedback.attachError', {
            organizationName: organization.organization_name,
          }),
          Level.ERROR
        )
      },
    })
  }

  handleCancel(): void {
    this.dialogRef.close(false)
  }

  private snackbar(message: string, level: Level): void {
    this.snackBarService.openSnackBar({ message, level }, 3000)
  }
}
