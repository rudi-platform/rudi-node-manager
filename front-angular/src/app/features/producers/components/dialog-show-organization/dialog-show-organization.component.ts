import { Component, Inject } from '@angular/core'
import { ConfirmDialogData, DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import {
  isOrganizationEditableOnPortal,
  LinkedProducerStatus,
  Organization,
  OrganizationStatus,
} from '@/app/core/models/organization.type'
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { ConfService } from '@/app/core/services/conf.service'
import { OrganizationsService } from '@/app/core/services/organizations.service'

@Component({
  selector: 'app-dialog-show-organization',
  imports: [DialogComponent, TranslateModule, ButtonComponent],
  templateUrl: './dialog-show-organization.component.html',
  styleUrl: './dialog-show-organization.component.scss',
})
export class DialogShowOrganizationComponent {
  readonly OrganizationStatus = OrganizationStatus
  readonly LinkedProducerStatus = LinkedProducerStatus
  readonly isOrganizationEditableOnPortal = isOrganizationEditableOnPortal
  dialogData: ConfirmDialogData

  constructor(
    private readonly dialogRef: MatDialogRef<DialogShowOrganizationComponent, boolean>,
    @Inject(MAT_DIALOG_DATA)
    public data: {
      organization: Organization
      edit: (organization: Organization) => void
      delete: (organization: Organization) => void
      detach: (organization: Organization) => void
    },
    private readonly translate: TranslateService,
    protected readonly confService: ConfService,
    protected readonly organizationsService: OrganizationsService
  ) {
    this.dialogData = {
      cancelText: this.translate.instant('common.actions.close'),
      isDanger: false,
    }
  }

  handleEdit() {
    this.handleCancel()
    this.data.edit(this.data.organization)
  }

  handleDelete() {
    this.handleCancel()
    this.data.delete(this.data.organization)
  }

  handleDetach() {
    this.handleCancel()
    this.data.detach(this.data.organization)
  }

  handleCancel() {
    this.dialogRef.close(false)
  }
}
