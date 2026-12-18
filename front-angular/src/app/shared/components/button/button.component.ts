import { Component, EventEmitter, Input, Output } from '@angular/core'
import { Router } from '@angular/router'
import { MatIconModule } from '@angular/material/icon'
import { MatTooltipModule } from '@angular/material/tooltip'
import { NgClass } from '@angular/common'

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule, NgClass],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss',
})
export class ButtonComponent {
  constructor(private router: Router) {}

  @Input() text?: string
  @Input() icon?: string
  @Input() ariaLabel?: string
  @Input() tooltip?: string

  @Input() variant: 'primary' | 'secondary' | 'outline' | 'header' | 'danger' = 'primary'
  @Input() type: 'button' | 'submit' = 'button'
  @Input() size: 's' | 'm' | 'l' = 'm'
  @Input() disabled: boolean = false
  @Input() loading: boolean = false

  @Input() route?: string

  @Output() clicked = new EventEmitter<void>()

  onClick() {
    if (this.disabled) return
    if (this.disabled || this.loading) {
      return
    }
    if (this.route) {
      this.router.navigate([this.route])
    } else {
      this.clicked.emit()
    }
  }

  get classes(): string[] {
    return ['btn', `btn-${this.variant}`, `btn-${this.size}`, `btn-${this.text ? 'text' : 'icon'}`]
  }
}
