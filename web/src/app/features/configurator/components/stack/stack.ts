import { Component, computed, inject, signal } from '@angular/core';

import { cellText, span, uLabel, ZONE_NAMES } from '../../models/rack';
import { type Drag, RackStore } from '../../services/rack-store';

/** The stack: one row per U, top first. Click to select, drag to move a whole U. */
@Component({
  selector: 'app-stack',
  templateUrl: './stack.html',
})
export class StackComponent {
  protected readonly store = inject(RackStore);
  /** Element id under a drag, for the drop outline. */
  protected readonly over = signal<string | null>(null);
  protected readonly rows = computed(() => {
    const s = this.store.state(),
      issues = this.store.issues();
    return s.rows
      .map((r, i) => {
        const flag = issues.filter((x) => x.i === i);
        const lvl = flag.some((x) => x.level === 'error') ? 'error' : flag.length ? 'warn' : '';
        const ulabel = uLabel(s, i);
        const [t, sub] = cellText(s, r, 0, i);
        return {
          i,
          lvl,
          ulabel,
          t,
          n: span(s, r),
          sub: flag[0] ? flag[0].msg.split(':')[0] : sub, // the stack shows a U's problems on its one cell
          dim: r[0][0] === 'empty',
          drag: r[0][0] !== 'empty',
          aria: `${ulabel} ${ZONE_NAMES[0]}: ${t} ${sub}`,
        };
      })
      .reverse();
  });

  protected dragStart(e: DragEvent, d: Drag, draggable = true): void {
    if (draggable) this.store.startDrag(e, d);
  }

  protected dragEnd(): void {
    this.store.endDrag();
    this.over.set(null);
  }

  protected dragOver(e: DragEvent, i: number, id: string): void {
    if (!this.store.canDrop(i, 0)) return;
    e.preventDefault();
    this.over.set(id);
  }

  protected dropOn(e: DragEvent, i: number): void {
    e.preventDefault();
    this.over.set(null);
    const d = this.store.dragging;
    if (d && this.store.canDrop(i, 0)) this.store.drop(d, i, 0);
  }
}
