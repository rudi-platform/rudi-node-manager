import { Component, computed, effect, inject, signal, Signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { MatIconModule } from '@angular/material/icon'
import { MatTooltipModule } from '@angular/material/tooltip'
import { MatDialog } from '@angular/material/dialog'
import { Router } from '@angular/router'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { catchError, map, of } from 'rxjs'
import {
  DynamicFormService,
  CatalogQueryParams,
  METADATA_PAGE_SIZE,
  MetadataSortField,
  SortDirection,
} from '@/app/core/services/dynamic-form.service'
import { DynamicFormStore } from '@/app/core/stores/dynamic-form.store'
import { OrganizationsService } from '@/app/core/services/organizations.service'
import { Organization } from '@/app/core/models/organization.type'
import { SnackBarService } from '@/app/core/services/snackbar.service'
import { Level } from '@/app/shared/components/notification-template/notification-template.component'
import { DialogComponent } from '@/app/shared/components/dialog/dialog.component'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import { SelectComponent, SelectOption } from '@/app/shared/components/form/select/select.component'
import { ReportsService } from '@/app/core/services/reports.service'
import { DialogShowReportComponent } from '@/app/features/reports/components/dialog-show-report/dialog-show-report.component'

@Component({
  selector: 'app-metadata',
  imports: [MatIconModule, MatTooltipModule, FormsModule, TranslateModule, ButtonComponent, SelectComponent],
  providers: [DynamicFormStore],
  templateUrl: './metadata.component.html',
  styleUrl: './metadata.component.scss',
})
export class MetadataComponent {
  readonly dynamicFormStore = inject(DynamicFormStore)
  private readonly dynamicFormService = inject(DynamicFormService)
  private readonly organizationsService = inject(OrganizationsService)
  private readonly reportsService = inject(ReportsService)
  private readonly translateService = inject(TranslateService)
  private readonly snackBarService = inject(SnackBarService)
  private readonly dialog = inject(MatDialog)
  private readonly router = inject(Router)

  readonly sortField = signal<MetadataSortField>('dataset_dates.updated')
  readonly sortDirection = signal<SortDirection>('desc')
  readonly limit = signal(METADATA_PAGE_SIZE)
  readonly offset = signal(0)
  readonly searchText = signal('')
  readonly committedSearchText = signal('')

  readonly selectedThemes = signal<string[]>([])
  readonly selectedKeywords = signal<string[]>([])
  readonly selectedStatuses = signal<string[]>([])
  readonly selectedProducers = signal<string[]>([])

  readonly availableThemes: Signal<SelectOption[]> = toSignal(
    this.dynamicFormService.getCountBy('theme').pipe(
      map((items) =>
        items
          .filter((i) => typeof i['theme'] === 'string' && Boolean(i['theme']))
          .map((i) => {
            const v = i['theme'] as string
            const count = typeof i['count'] === 'number' ? i['count'] : undefined
            const base = v.charAt(0).toUpperCase() + v.slice(1)
            return { value: v, label: count === undefined ? base : `${base} (${count})` }
          })
      ),
      catchError(() => of([] as SelectOption[]))
    ),
    { initialValue: [] as SelectOption[] }
  )

  readonly availableKeywords: Signal<SelectOption[]> = toSignal(
    this.dynamicFormService.getCountBy('keywords').pipe(
      map((items) =>
        items
          .filter((i) => typeof i['keywords'] === 'string' && Boolean(i['keywords']))
          .map((i) => {
            const v = i['keywords'] as string
            const count = typeof i['count'] === 'number' ? i['count'] : undefined
            return { value: v, label: count === undefined ? v : `${v} (${count})` }
          })
      ),
      catchError(() => of([] as SelectOption[]))
    ),
    { initialValue: [] as SelectOption[] }
  )

  readonly availableStatuses: Signal<SelectOption[]> = toSignal(
    this.dynamicFormService.getCountBy('metadata_status').pipe(
      map((items) =>
        items
          .filter((i) => typeof i['metadata_status'] === 'string' && Boolean(i['metadata_status']))
          .map((i) => {
            const v = i['metadata_status'] as string
            const raw = this.translateService.instant(`metadata.status.${v}`)
            const count = typeof i['count'] === 'number' ? i['count'] : undefined
            const base = typeof raw === 'string' ? raw : v
            return { value: v, label: count === undefined ? base : `${base} (${count})` }
          })
      ),
      catchError(() => of([] as SelectOption[]))
    ),
    { initialValue: [] as SelectOption[] }
  )

  readonly availableProducers: Signal<SelectOption[]> = toSignal(
    this.dynamicFormService.getCountBy('producer').pipe(
      map((items) =>
        items
          .filter((i) => i['producer'] !== null && typeof i['producer'] === 'object')
          .map((i) => {
            const p = i['producer'] as Record<string, unknown>
            const name = typeof p['organization_name'] === 'string' ? p['organization_name'] : ''
            const count = typeof i['count'] === 'number' ? i['count'] : undefined
            return { value: name, label: count === undefined ? name : `${name} (${count})` }
          })
          .filter((o) => Boolean(o.value))
      ),
      catchError(() => of([] as SelectOption[]))
    ),
    { initialValue: [] as SelectOption[] }
  )

  readonly baseParams = computed<CatalogQueryParams>(() => {
    const search = this.committedSearchText()
    const params: CatalogQueryParams = {
      sort_by: this.sortField(),
      sort_dir: this.sortDirection(),
      limit: this.limit(),
    }
    if (search) params.searchTerms = search
    const theme = this.selectedThemes()[0]
    if (theme) params.filter_theme = theme
    const status = this.selectedStatuses()[0]
    if (status) params.filter_metadata = status
    const keywords = this.selectedKeywords()
    if (keywords.length) params.filter_keywords = keywords
    const producer = this.selectedProducers()[0]
    if (producer) params.filter_producer = producer
    return params
  })

  constructor() {
    effect(
      () => {
        const params = this.baseParams()
        this.offset.set(0)
        this.dynamicFormStore.fetchRecords({ params: { ...params, offset: 0 }, append: false })
      },
      { allowSignalWrites: true }
    )
  }

  readonly arrowDirection = computed(() => (this.sortDirection() === 'asc' ? 'north' : 'south'))

  readonly hasActiveFilters = computed(
    () =>
      this.selectedThemes().length > 0 ||
      this.selectedKeywords().length > 0 ||
      this.selectedStatuses().length > 0 ||
      this.selectedProducers().length > 0
  )

  clearFilters(): void {
    this.selectedThemes.set([])
    this.selectedKeywords.set([])
    this.selectedStatuses.set([])
    this.selectedProducers.set([])
  }

  toggleStatus(status: string): void {
    this.selectedStatuses.set(this.isStatusSelected(status) ? [] : [status])
  }

  isStatusSelected(status: string): boolean {
    return this.selectedStatuses()[0] === status
  }

  search(): void {
    this.committedSearchText.set(this.searchText())
  }

  toggleSort(field: MetadataSortField): void {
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
    this.dynamicFormStore.fetchRecords({
      params: { ...this.baseParams(), offset: newOffset },
      append: true,
    })
  }

  getTitle(meta: Record<string, unknown>): string {
    const title = meta['resource_title']
    if (Array.isArray(title)) {
      const entry = (title as { lang: string; text: string }[]).find((t) => t.lang === 'fr') ?? title[0]
      return typeof entry === 'object' && entry !== null ? String((entry as { text: unknown }).text) : ''
    }
    return typeof title === 'string' ? title : ''
  }

  getProducerName(meta: Record<string, unknown>): string {
    const producer = meta['producer']
    if (typeof producer === 'object' && producer !== null && 'organization_name' in producer) {
      return String((producer as Record<string, unknown>)['organization_name'])
    }
    return ''
  }

  getProducerImageUrl(meta: Record<string, unknown>): string | null {
    const producer = meta['producer']
    if (typeof producer === 'object' && producer !== null) {
      return this.organizationsService.getImageUrl(producer as Organization)
    } else {
      return null
    }
  }

  getUpdatedAt(meta: Record<string, unknown>): string {
    const dates = meta['dataset_dates'] as Record<string, unknown> | undefined
    const raw = dates?.['updated'] ?? dates?.['created']
    return typeof raw === 'string'
      ? new Date(raw).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
      : ''
  }

  readonly expandedIds = signal(new Set<string>())

  readonly allExpanded = computed(() => {
    const records = this.dynamicFormStore.records()
    return records.length > 0 && records.every((m) => this.expandedIds().has(String(m['global_id'])))
  })

  toggleAll(): void {
    if (this.expandedIds().size === 0) {
      this.expandedIds.set(new Set(this.dynamicFormStore.records().map((m) => String(m['global_id']))))
    } else {
      this.expandedIds.set(new Set())
    }
  }

  toggleExpand(id: string): void {
    this.expandedIds.update((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  isExpanded(id: string): boolean {
    return this.expandedIds().has(id)
  }

  getSynopsis(meta: Record<string, unknown>): string {
    const synopsis = meta['synopsis']
    if (!Array.isArray(synopsis)) return ''
    const entry = (synopsis as { lang: string; text: string }[]).find((t) => t.lang === 'fr') ?? synopsis[0]
    return typeof entry === 'object' && entry !== null ? String((entry as { text: unknown }).text) : ''
  }

  getKeywords(meta: Record<string, unknown>): string[] {
    const kw = meta['keywords']
    return Array.isArray(kw) ? ((kw as unknown[]).filter((k) => typeof k === 'string') as string[]) : []
  }

  getContacts(meta: Record<string, unknown>): { id: string; name: string }[] {
    const contacts = meta['contacts']
    if (!Array.isArray(contacts)) return []
    return (contacts as Record<string, unknown>[]).map((c) => ({
      id: typeof c['contact_id'] === 'string' ? c['contact_id'] : '',
      name: typeof c['contact_name'] === 'string' ? c['contact_name'] : '',
    }))
  }

  getLicence(meta: Record<string, unknown>): string {
    const access = meta['access_condition'] as Record<string, unknown> | undefined
    const licence = access?.['licence'] as Record<string, unknown> | undefined
    const label = licence?.['licence_label']
    if (typeof label === 'string') return label
    const type = licence?.['licence_type']
    return typeof type === 'string' ? type : ''
  }

  getMediaFormats(meta: Record<string, unknown>): { name: string; type: string; url?: string }[] {
    const formats = meta['available_formats']
    if (!Array.isArray(formats)) return []
    return (formats as Record<string, unknown>[]).map((f) => {
      const connector = f['connector'] as Record<string, unknown> | undefined
      return {
        name: typeof f['media_name'] === 'string' ? f['media_name'] : '',
        type: typeof f['media_type'] === 'string' ? f['media_type'] : '',
        url: typeof connector?.['url'] === 'string' ? connector['url'] : undefined,
      }
    })
  }

  downloadMedia(media: { name: string; type: string; url?: string }): void {
    if (!media.url) return
    const a = document.createElement('a')
    a.href = media.url
    if (media.type === 'FILE') a.download = media.name
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.click()
  }

  editMetadata(meta: Record<string, unknown>): void {
    this.router.navigate(['/metadata/form', meta['global_id']])
  }

  getStatusClass(status: unknown): string {
    switch (status) {
      case 'published':
      case 'local':
        return 'tag-success'
      case 'sent':
        return 'tag-warning'
      default:
        return 'tag-error'
    }
  }

  openLatestReport(meta: Record<string, unknown>): void {
    this.reportsService
      .getReports({ resource_id: String(meta['global_id']), sort_by: 'submission_date', sort_dir: 'desc', limit: 1 })
      .subscribe({
        next: ([report]) => {
          if (!report) {
            this.snackBarService.openSnackBar(
              { message: this.translateService.instant('metadata.feedback.noReport'), level: Level.INFO },
              3000
            )
            return
          }
          this.dialog.open(DialogShowReportComponent, { ariaLabel: report.resource_title, data: { report } })
        },
        error: (err) => {
          console.error(err)
          this.snackBarService.openSnackBar(
            { message: this.translateService.instant('metadata.feedback.reportError'), level: Level.ERROR },
            3000
          )
        },
      })
  }

  openDeleteDialog(meta: Record<string, unknown>): void {
    const title = this.getTitle(meta)
    const dialogRef = this.dialog.open(DialogComponent, {
      data: {
        title: this.translateService.instant('metadata.dialog.delete.title'),
        message: this.translateService.instant('metadata.dialog.delete.message', { title }),
        confirmText: this.translateService.instant('common.actions.delete'),
        cancelText: this.translateService.instant('common.actions.cancel'),
        isDanger: true,
      },
    })
    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) this.deleteMetadata(meta)
    })
  }

  private deleteMetadata(meta: Record<string, unknown>): void {
    this.dynamicFormStore.deleteRecord(meta).subscribe({
      next: () => {
        this.snackBarService.openSnackBar(
          {
            message: this.translateService.instant('metadata.feedback.deleteSuccess', { title: this.getTitle(meta) }),
            level: Level.SUCCESS,
          },
          3000
        )
        this.dynamicFormStore.fetchRecords({
          params: { ...this.baseParams(), offset: 0 },
          append: false,
        })
        this.offset.set(0)
      },
      error: (err) => {
        console.error(err)
        this.snackBarService.openSnackBar(
          { message: this.translateService.instant('metadata.feedback.deleteError'), level: Level.ERROR },
          3000
        )
      },
    })
  }
}
