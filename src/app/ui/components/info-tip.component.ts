import { Component, ElementRef, HostListener, Input, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DOMAIN_GLOSSARY, GlossaryEntry, GlossaryTermId } from '../../domain/glossary.data';

@Component({
  selector: 'ygg-info-tip',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="tip-anchor">
      <button
        type="button"
        class="tip-trigger"
        [attr.aria-label]="entry().title"
        [attr.aria-expanded]="open()"
        [title]="entry().title"
        (click)="toggle($event)"
      >
        <span class="material-symbols-outlined" style="font-size: 14px;" aria-hidden="true">help</span>
      </button>

      @if (open()) {
        <div
          class="tip-popover"
          [class.tip-align-right]="align === 'right'"
          [class.tip-align-center]="align === 'center'"
          role="dialog"
          (click)="$event.stopPropagation()"
        >
          <div class="tip-head">
            <span class="material-symbols-outlined" style="font-size: 16px; color: var(--accent);" aria-hidden="true">info</span>
            <strong>{{ entry().title }}</strong>
            <span class="spacer"></span>
            <button type="button" class="tip-close" aria-label="Fechar dica" (click)="open.set(false)">
              <span class="material-symbols-outlined" style="font-size: 15px;">close</span>
            </button>
          </div>
          <p class="tip-body">{{ entry().summary }}</p>
          @if (entry().example) {
            <div class="tip-example">{{ entry().example }}</div>
          }
        </div>
      }
    </span>
  `,
  styles: [`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }
    .tip-anchor {
      position: relative;
      display: inline-flex;
      align-items: center;
    }
    .tip-trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      padding: 0;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      color: var(--text-secondary);
      cursor: pointer;
      transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
    }
    .tip-trigger:hover,
    .tip-trigger[aria-expanded='true'] {
      border-color: var(--accent);
      color: var(--accent);
      background: var(--accent-soft);
    }
    .tip-popover {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      z-index: 65;
      width: 310px;
      max-width: min(310px, 86vw);
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      box-shadow: var(--shadow-md);
      text-align: left;
      font-family: var(--font-sans);
      font-weight: 400;
      line-height: 1.45;
      color: var(--text-primary);
      text-transform: none;
      letter-spacing: normal;
    }
    .tip-align-right {
      left: auto;
      right: 0;
    }
    .tip-align-center {
      left: 50%;
      transform: translateX(-50%);
    }
    .tip-head {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
      font-size: 13px;
      font-family: var(--font-display);
    }
    .tip-close {
      border: none;
      background: transparent;
      color: var(--text-secondary);
      cursor: pointer;
      padding: 2px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
    }
    .tip-close:hover {
      background: var(--bg-surface-low);
      color: var(--text-primary);
    }
    .tip-body {
      margin: 0;
      font-size: 12.5px;
      color: var(--text-secondary);
    }
    .tip-example {
      margin-top: 8px;
      padding: 7px 9px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 11.5px;
      color: var(--text-primary);
    }
  `],
})
export class InfoTipComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) term!: GlossaryTermId;
  @Input() align: 'left' | 'right' | 'center' = 'left';

  readonly open = signal(false);

  readonly entry = computed<GlossaryEntry>(() => {
    return DOMAIN_GLOSSARY[this.term] ?? {
      title: 'Informação',
      summary: 'Recurso do motor de decisão Yggdrasil.',
    };
  });

  toggle(event: Event): void {
    event.stopPropagation();
    this.open.update((v) => !v);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open.set(false);
  }
}
