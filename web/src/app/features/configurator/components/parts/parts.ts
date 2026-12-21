import { Component, computed, inject, signal } from '@angular/core';

import { type Part, FILAMENT_LABEL, byFilament } from '../../models/rack';
import { RackStore } from '../../services/rack-store';

/** Parts to print, grouped by filament, one STL button each. */
@Component({
  selector: 'app-parts',
  template: `
    <table class="parts">
      <tbody>
        @for (g of groups(); track g.f) {
          <tr class="group">
            <th colspan="3" scope="colgroup">
              <span class="swatch" [style.background]="g.colour"></span>{{ g.label }} ·
              {{ g.count }}
            </th>
          </tr>
          @for (p of g.parts; track p.name) {
            <tr>
              <td>{{ p.name }}</td>
              <td class="qty">× {{ p.qty }}</td>
              <td>
                <button
                  type="button"
                  class="btn"
                  [disabled]="store.blocked() || busy().has(p.name)"
                  [title]="store.blocked() ? 'Fix the problems listed first' : ''"
                  [attr.aria-label]="'Download the STL: ' + p.name"
                  (click)="download(p)"
                >
                  {{ busy().has(p.name) ? '…' : 'STL' }}
                </button>
              </td>
            </tr>
          }
        }
      </tbody>
    </table>
  `,
})
export class PartsComponent {
  protected readonly store = inject(RackStore);
  protected readonly busy = signal(new Set<string>());
  protected readonly groups = computed(() => {
    const colors = this.store.state().colors as unknown as Record<string, string>;
    return byFilament(this.store.parts()).map(([f, parts]) => ({
      f,
      parts,
      label: FILAMENT_LABEL[f],
      count: parts.reduce((a, p) => a + p.qty, 0),
      colour: f === 'any' ? null : colors[f] || '#F7F7F4',
    }));
  });

  protected async download(p: Part): Promise<void> {
    this.busy.update((b) => new Set(b).add(p.name));
    await this.store.downloadPart(p);
    this.busy.update((b) => {
      const n = new Set(b);
      n.delete(p.name);
      return n;
    });
  }
}
