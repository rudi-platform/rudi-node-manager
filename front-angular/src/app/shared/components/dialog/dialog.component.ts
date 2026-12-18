import { Component, Inject, Input, Optional } from '@angular/core'
import { MatButtonModule } from '@angular/material/button'
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog'
import { ButtonComponent } from '@/app/shared/components/button/button.component'

export interface ConfirmDialogData {
  title?: string
  message?: string
  confirmText?: string
  cancelText: string
  isDanger: boolean
  isJson?: boolean
}

@Component({
  selector: 'app-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, ButtonComponent],
  templateUrl: './dialog.component.html',
  styleUrl: './dialog.component.scss',
})
export class DialogComponent {
  @Input() data!: ConfirmDialogData
  @Input() onConfirm?: () => void
  @Input() onCancel?: () => void
  @Input() loading = false

  constructor(
    @Optional() private dialogRef: MatDialogRef<DialogComponent, boolean>,
    @Optional() @Inject(MAT_DIALOG_DATA) public injectedData: ConfirmDialogData
  ) {
    if (this.injectedData) {
      this.data = this.injectedData
    }
  }

  confirm() {
    if (this.onConfirm) {
      this.onConfirm()
    } else if (this.dialogRef) {
      this.dialogRef.close(true)
    }
  }

  cancel() {
    if (this.onCancel) {
      this.onCancel()
    } else if (this.dialogRef) {
      this.dialogRef.close(false)
    }
  }

  close(runAction: boolean) {
    if (this.dialogRef) {
      this.dialogRef.close(runAction)
    }
  }
}
