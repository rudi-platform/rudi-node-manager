import { Component, EventEmitter, inject, Input, OnDestroy, Output } from '@angular/core'
import { MatIcon } from '@angular/material/icon'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { FileSizePipe } from '@/app/shared/pipes/file-size.pipe'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { ConfService } from '@/app/core/services/conf.service'
import { AppConf } from '@/app/core/models/app-conf.type'

@Component({
  selector: 'app-image-upload',
  standalone: true,
  imports: [MatIcon, TranslateModule, ButtonComponent, FileSizePipe],
  templateUrl: './image-upload.component.html',
  styleUrl: './image-upload.component.scss',
})
export class ImageUploadComponent implements OnDestroy {
  private readonly snackBarService = inject(SnackBarService)
  private readonly translateService = inject(TranslateService)
  protected readonly confService = inject(ConfService)

  @Input() label: string | null = null
  @Input() set file(value: File | null) {
    this.revokePreview()
    this.currentFile = value
    this.previewUrl = value ? URL.createObjectURL(value) : null
  }
  @Output() fileChange = new EventEmitter<File | null>()

  previewUrl: string | null = null
  private currentFile: File | null = null

  get file(): File | null {
    return this.currentFile
  }

  onFileChange(event: Event, imageConfig: AppConf['organizationImage']): void {
    const input = event.target as HTMLInputElement
    const selected = input.files?.[0]
    input.value = ''
    if (!selected) return
    if (!imageConfig.types.includes(selected.type)) {
      this.snackBarService.add(
        this.translateService.instant('common.form.imageInvalidType', {
          types: imageConfig.types.map((type) => type.replace(/^image\//, '').toUpperCase()).join(', '),
        })
      )
      return
    }
    if (selected.size > imageConfig.maxSize) {
      this.snackBarService.add(
        this.translateService.instant('common.form.imageTooLarge', {
          max: new FileSizePipe().transform(imageConfig.maxSize),
        })
      )
      return
    }
    this.fileChange.emit(selected)
  }

  remove(): void {
    this.fileChange.emit(null)
  }

  ngOnDestroy(): void {
    this.revokePreview()
  }

  private revokePreview(): void {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
  }
}
