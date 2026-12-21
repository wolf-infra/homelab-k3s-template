import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';

import { CATEGORIES, DEVICES, NOTE, deviceIcon, spanOf } from '../../models/rack';
import { RackStore } from '../../services/rack-store';

/** The device catalogue: a drawer beside the stack (not modal, so cards can be dragged onto it). */
@Component({
  selector: 'app-picker',
  templateUrl: './picker.html',
})
export class PickerComponent {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  protected readonly store = inject(RackStore);
  protected readonly q = signal('');
  protected readonly cat = signal('all');
  protected readonly cats = [
    ['all', 'All', CATEGORIES.flatMap((c) => c[2])] as const,
    ...CATEGORIES,
  ];
  protected readonly sections = computed(() => {
    const s = this.store.state(),
      q = this.q().trim().toLowerCase(),
      cat = this.cat();
    return CATEGORIES.filter(([c]) => cat === 'all' || c === cat)
      .map(([, title, keys]) => ({
        title,
        cards: keys
          .filter((k) => !q || `${DEVICES[k]} ${NOTE[k]} ${title}`.toLowerCase().includes(q))
          .map((k) => ({
            k,
            name: DEVICES[k],
            note: NOTE[k],
            u: spanOf(s, k),
            icon: deviceIcon(s, k),
          })),
      }))
      .filter((x) => x.cards.length);
  });

  toggle(): void {
    const d = this.dialog().nativeElement;
    if (d.open) return d.close();
    this.q.set('');
    this.search().nativeElement.value = '';
    d.show();
    this.search().nativeElement.focus();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }
}
