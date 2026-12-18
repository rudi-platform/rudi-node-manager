import { CKEditor, ckEditorConfig } from '@/app/core/constantes/CKEDITOR'
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatIcon } from '@angular/material/icon'
import { MatSelectModule } from '@angular/material/select'
import { CKEditorModule } from '@ckeditor/ckeditor5-angular'
import { TranslateModule } from '@ngx-translate/core'

type DictEntry = { lang: string; text: string; html?: string }
type DictFieldType = 'DICTIONARY_STRING' | 'DICTIONARY_TEXTAREA' | 'DICTIONARY_TEXTAREA_RICH'

@Component({
  selector: 'app-dictionary',
  imports: [MatFormFieldModule, MatSelectModule, MatIcon, CKEditorModule, TranslateModule],
  templateUrl: './dictionary.component.html',
  styleUrl: './dictionary.component.scss',
})
export class DictionaryComponent implements OnChanges {
  @Input() entries: DictEntry[] = []
  @Input() fieldType: DictFieldType = 'DICTIONARY_STRING'
  @Input() readOnly = false
  @Input() placeholder?: string
  @Input() minLength: number | null = null
  @Input() maxLength: number | null = null
  @Input() required = false
  @Input() langOptions: { value: string; label: string }[] = []
  @Input() fieldName = ''
  @Output() valueChange = new EventEmitter<DictEntry[]>()

  readonly Editor = CKEditor
  readonly editorConfig = ckEditorConfig

  activeLang: string | null = null

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['entries'] && !this.activeLang) {
      const first = this.entries[0]
      if (first) this.activeLang = first.lang
    }
  }

  get langs(): string[] {
    return this.entries.map((e) => e.lang)
  }

  getText(lang: string | null): string {
    if (!lang) return ''
    return this.entries.find((e) => e.lang === lang)?.text ?? ''
  }

  toggleLang(lang: string): void {
    const updated = this.entries.filter((e) => e.lang !== lang)
    if (this.activeLang === lang) this.activeLang = updated[0]?.lang ?? null
    this.valueChange.emit(updated)
  }

  onLangsChange(selected: string[]): void {
    const isRich = this.fieldType === 'DICTIONARY_TEXTAREA_RICH'
    const updated = selected.map(
      (lang) =>
        this.entries.find((e) => e.lang === lang) ?? (isRich ? { lang, text: '', html: '' } : { lang, text: '' })
    )
    if (this.activeLang && !selected.includes(this.activeLang)) {
      this.activeLang = updated[0]?.lang ?? null
    }
    if (!this.activeLang && updated.length) this.activeLang = updated[0].lang
    this.valueChange.emit(updated)
  }

  setText(lang: string | null, text: string): void {
    if (!lang) return
    this.valueChange.emit(this.entries.map((e) => (e.lang === lang ? { ...e, text } : e)))
  }

  onCkReady(editor: { setData: (data: string) => void }, initialText: string): void {
    editor.setData(initialText)
  }

  setRich(lang: string | null, html: string): void {
    if (!lang) return
    const plainText = html.replace(/<[^>]*>/g, '').trim()
    this.valueChange.emit(this.entries.map((e) => (e.lang === lang ? { ...e, text: plainText, html } : e)))
  }
}
