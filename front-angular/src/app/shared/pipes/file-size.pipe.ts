import { Pipe, PipeTransform } from '@angular/core'

@Pipe({ name: 'fileSize', standalone: true })
export class FileSizePipe implements PipeTransform {
  transform(bytes: number): string {
    if (bytes < 1024) return `${bytes} o`
    if (bytes < 1024 * 1024) return `${Number.parseFloat((bytes / 1024).toFixed(1))} Ko`
    if (bytes < 1024 * 1024 * 1024) return `${Number.parseFloat((bytes / (1024 * 1024)).toFixed(1))} Mo`
    return `${Number.parseFloat((bytes / (1024 * 1024 * 1024)).toFixed(1))} Go`
  }
}
