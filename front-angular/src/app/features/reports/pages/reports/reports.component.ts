import { Component, computed, effect, inject, signal } from '@angular/core'
import { MatIconModule } from '@angular/material/icon'
import { MatDialog } from '@angular/material/dialog'
import { TranslateModule } from '@ngx-translate/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { ReportsStore } from '@/app/core/stores/reports.store'
import { Report } from '@/app/core/models/report.type'
import { ReportSortField, REPORTS_PAGE_SIZE, SortDirection } from '@/app/core/services/reports.service'
import { DialogShowReportComponent } from '../../components/dialog-show-report/dialog-show-report.component'

@Component({
  selector: 'app-reports',
  imports: [MatIconModule, TranslateModule, ButtonComponent],
  providers: [ReportsStore],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  protected readonly store = inject(ReportsStore)
  private readonly dialog = inject(MatDialog)

  readonly sortField = signal<ReportSortField>('submission_date')
  readonly sortDirection = signal<SortDirection>('desc')
  readonly limit = signal(REPORTS_PAGE_SIZE)
  readonly offset = signal(0)

  constructor() {
    effect(
      () => {
        const params = { sort_by: this.sortField(), sort_dir: this.sortDirection(), limit: this.limit() }
        this.offset.set(0)
        this.store.fetchReports({ params: { ...params, offset: 0 }, append: false })
      },
      { allowSignalWrites: true }
    )
  }

  readonly arrowDirection = computed(() => (this.sortDirection() === 'asc' ? 'north' : 'south'))

  toggleSort(field: ReportSortField): void {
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
    this.store.fetchReports({
      params: {
        sort_by: this.sortField(),
        sort_dir: this.sortDirection(),
        limit: this.limit(),
        offset: newOffset,
      },
      append: true,
    })
  }

  getSubmissionDate(report: Report): string {
    return report.submission_date
      ? new Date(report.submission_date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
      : ''
  }

  openReportDialog(report: Report): void {
    this.dialog.open(DialogShowReportComponent, {
      ariaLabel: report.resource_title,
      data: { report },
    })
  }
}
