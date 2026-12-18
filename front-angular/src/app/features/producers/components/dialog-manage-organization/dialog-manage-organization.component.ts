import { Component, Inject, inject, OnInit, ViewChild } from '@angular/core'
import { ConfirmDialogData, DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { FormInputComponent } from '@/app/shared/components/form/input/input.component'
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog'
import { Organization } from '@/app/core/models/organization.type'
import { OrganizationImageUploadError, OrganizationsStore } from '@/app/core/stores/organizations.store'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { TextareaComponent } from '@/app/shared/components/form/textarea/textarea.component'
import { FormsModule, NgForm } from '@angular/forms'
import { HttpErrorResponse } from '@angular/common/http'
import { v4 as uuidv4 } from 'uuid'
import { ConfService } from '@/app/core/services/conf.service'
import { ImageUploadComponent } from '@/app/shared/components/form/image-upload/image-upload.component'

type Mode = 'add' | 'edit'

export interface ManageOrganizationDialogData {
  organization?: Organization
  mode: Mode
}

@Component({
  selector: 'app-dialog-manage-organization',
  standalone: true,
  imports: [DialogComponent, FormInputComponent, TranslateModule, TextareaComponent, FormsModule, ImageUploadComponent],
  providers: [OrganizationsStore],
  templateUrl: './dialog-manage-organization.component.html',
  styleUrl: './dialog-manage-organization.component.scss',
})
export class DialogManageOrganizationComponent implements OnInit {
  protected readonly store = inject(OrganizationsStore)

  @ViewChild('organizationForm') organizationForm!: NgForm

  organization_id: string = ''
  organization_name: string = ''
  organization_caption: string = ''
  organization_summary: string = ''
  organization_address: string = ''
  organizationImage: File | null = null
  organization_url: string = ''
  organization_email: string = ''
  organization_phone: string = ''
  organization_update_message: string = ''
  currentImageUrl: string | null = null
  dialogData!: ConfirmDialogData
  isSubmitting = false

  ngOnInit() {
    if (this.data.mode === 'add' && !this.organization_id) {
      this.organization_id = uuidv4()
    }
  }

  constructor(
    private readonly dialogRef: MatDialogRef<DialogManageOrganizationComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: ManageOrganizationDialogData,
    private readonly snackBarService: SnackBarService,
    private readonly translate: TranslateService,
    protected readonly confService: ConfService
  ) {
    if (this.data.mode === 'edit' && this.data.organization) {
      this.organization_id = this.data.organization.organization_id
      this.organization_name = this.data.organization.organization_name
      this.organization_caption = this.data.organization.organization_caption ?? ''
      this.organization_summary = this.data.organization.organization_summary ?? ''
      this.organization_address = this.data.organization.organization_address ?? ''
      this.organization_url = this.data.organization.organization_url ?? ''
      this.organization_email = this.data.organization.organization_email ?? ''
      this.organization_phone = this.data.organization.organization_phone ?? ''
      this.currentImageUrl = this.store.getImageUrl(this.data.organization)
    }

    this.dialogData = {
      title: this.translate.instant(
        this.data.mode === 'edit' ? 'organizations.dialog.manage.titleEdit' : 'organizations.dialog.manage.titleAdd'
      ),
      confirmText: this.translate.instant(
        this.isPortalUpdate ? 'organizations.dialog.manage.confirmUpdateRequest' : 'common.actions.submit'
      ),
      cancelText: this.translate.instant('common.actions.cancel'),
      isDanger: false,
    }
  }

  snackbar(message: string, level: Level): void {
    this.snackBarService.openSnackBar({ message, level }, 3000)
  }

  get isPortalUpdate(): boolean {
    return this.data.mode === 'edit' && this.confService.isPortalConnected()
  }

  handleConfirm() {
    if (this.isSubmitting) return
    if (this.organizationForm.invalid) {
      this.organizationForm.form.markAllAsTouched()
      return
    }

    const isPortalConnected = this.confService.isPortalConnected()
    const isEdit = this.data.mode === 'edit'
    const coordinates = isEdit ? this.data.organization?.organization_coordinates : undefined

    const newOrganization: Organization = {
      organization_id: this.organization_id,
      organization_name: this.organization_name,
      organization_caption: this.organization_caption,
      organization_summary: this.organization_summary,
      organization_address: this.organization_address,
      ...(coordinates && { organization_coordinates: coordinates }),
      ...(isPortalConnected && {
        organization_url: this.organization_url || undefined,
        organization_email: this.organization_email || undefined,
        organization_phone: this.organization_phone || undefined,
      }),
      ...(this.isPortalUpdate && {
        organization_update_message: this.organization_update_message || undefined,
      }),
    }

    const image = isPortalConnected ? this.organizationImage : null
    const request = isEdit
      ? this.store.updateOrganization(newOrganization, image)
      : this.store.createOrganization(newOrganization, image)

    this.isSubmitting = true
    request.subscribe({
      next: () => {
        const key = !isEdit
          ? 'organizations.feedback.saveSuccessCreated'
          : this.isPortalUpdate
            ? 'organizations.feedback.updateRequestSuccess'
            : 'organizations.feedback.saveSuccessEdited'
        this.snackbar(
          this.translate.instant(key, { organizationName: newOrganization.organization_name }),
          Level.SUCCESS
        )
        this.dialogRef.close(true)
      },
      error: (err) => {
        console.error(err)
        this.isSubmitting = false
        this.snackbar(this.getErrorMessage(err), Level.ERROR)
      },
    })
  }

  private getErrorMessage(err: unknown): string {
    if (err instanceof OrganizationImageUploadError) {
      const reason = (err.cause as HttpErrorResponse)?.error?.message
      const prefix = this.data.mode === 'edit' ? 'organizations.feedback.imageUploadUpdateError' : 'organizations.feedback.imageUploadError'
      return reason
        ? this.translate.instant(`${prefix}WithReason`, { reason })
        : this.translate.instant(prefix)
    }
    return this.translate.instant(this.getErrorKey(err))
  }

  private getErrorKey(err: unknown): string {
    if (this.isPortalUpdate) {
      const status = (err as HttpErrorResponse)?.status
      if (status === 409) return 'organizations.feedback.updateConflictError'
      if (status === 403) return 'organizations.feedback.updateForbiddenError'
    }
    return 'organizations.feedback.saveError'
  }

  handleCancel() {
    this.dialogRef.close(false)
  }
}
