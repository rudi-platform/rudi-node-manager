import { Component, Inject } from '@angular/core'
import { ConfirmDialogData, DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { Report } from '@/app/core/models/report.type'

@Component({
  selector: 'app-dialog-show-report',
  imports: [DialogComponent, TranslateModule],
  templateUrl: './dialog-show-report.component.html',
  styleUrl: './dialog-show-report.component.scss',
})
export class DialogShowReportComponent {
  dialogData: ConfirmDialogData

  constructor(
    private readonly dialogRef: MatDialogRef<DialogShowReportComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: { report: Report },
    private readonly translate: TranslateService
  ) {
    this.dialogData = {
      cancelText: this.translate.instant('common.actions.close'),
      isDanger: false,
    }
  }

  handleCancel() {
    this.dialogRef.close(false)
  }
}
