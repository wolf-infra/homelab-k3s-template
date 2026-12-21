import { Component, computed, inject } from '@angular/core';

import { SegComponent, type SegOption } from '../../../../shared/components/seg/seg';
import {
  type RackState,
  BACK_HELP,
  DEVICES,
  SHORT,
  dims,
  hasTag,
  hostname,
  isDevice,
  isWide,
  maxBricks,
  rowAt,
  span,
  tagName,
} from '../../models/rack';
import { RackStore } from '../../services/rack-store';
import { IssueListComponent } from '../issue-list/issue-list';

const BACKS: SegOption[] = [
  ['vent', 'Vented'],
  ['slots', 'Slots'],
  ['solid', 'Solid'],
  ['switch', 'Switch'],
  ['open', 'Open'],
];
const PORTS: SegOption[] = [
  [4, '4'],
  [6, '6'],
  [8, '8 (4 + 4)'],
];

/** The selected U's front, middle and back. */
@Component({
  selector: 'app-inspector',
  imports: [SegComponent, IssueListComponent],
  host: { class: 'inspector' },
  templateUrl: './inspector.html',
})
export class InspectorComponent {
  protected readonly store = inject(RackStore);
  protected readonly devices = Object.entries(DEVICES);
  protected readonly backs = BACKS;
  protected readonly ports = PORTS;
  protected readonly backHelp = BACK_HELP;
  protected readonly vm = computed(() => {
    const s = this.store.state(),
      i = this.store.selected();
    if (i === null || !s.rows[i]) return null;
    const r = s.rows[i],
      [f, m, b] = r,
      k = rowAt(s, i),
      n = span(s, r),
      dev = isDevice(f[0]),
      wide = isWide(s, f[0]);
    return {
      i,
      f,
      m,
      b,
      last: i + 1 >= s.rows.length,
      title: `${n > 1 ? `U${k + 1}–${k + n}` : `U${k + 1}`} · ${f[0] === 'empty' ? 'empty' : tagName(s, i) || SHORT[f[0]]}`,
      meta: dev ? `${DEVICES[f[0]]} · ${n}U · ${dims(s, f[0])[1]} mm deep` : DEVICES[f[0]],
      issues: this.store.issues().filter((x) => x.i === i),
      tag: hasTag(s, f[0]) ? tagName(s, i) : null,
      middles: (dev
        ? wide
          ? [['rails', 'Rails']]
          : [['shelf', 'Shelf']]
        : [
            ['none', 'Nothing'],
            ['caddy', 'Brick caddy'],
            ['tray', 'Cable tray'],
          ]) as SegOption[],
      bricks: Array.from({ length: maxBricks(s) + 1 }, (_, j): SegOption => [j, String(j)]),
      midHelp: dev
        ? wide
          ? `The ${SHORT[f[0]]} sits on the rails.`
          : 'The shelf can carry a power brick behind the device and the controller.'
        : 'Behind a panel: power bricks and the controller, or cables.',
    };
  });

  protected edit(fn: (s: RackState, i: number) => void): void {
    const i = this.store.selected();
    if (i !== null) this.store.update((s) => fn(s, i));
  }

  protected setHost(input: HTMLInputElement): void {
    const v = (input.value = hostname(input.value));
    this.edit((s, i) => {
      s.rows[i][0][1] = v;
    });
  }

  protected setMiddle(v: string | number): void {
    this.edit((s, i) => {
      s.rows[i][1] =
        v === 'caddy'
          ? [
              'caddy',
              Math.min(3, maxBricks(s)),
              !s.rows.some((r) => ['shelf', 'caddy'].includes(r[1][0]) && r[1][2]),
            ]
          : v === 'shelf'
            ? ['shelf', false, false]
            : [String(v)];
    });
  }

  protected setMid(index: 1 | 2, v: number | boolean): void {
    this.edit((s, i) => {
      (s.rows[i][1] as unknown[])[index] = v;
    });
  }

  protected setPorts(v: string | number): void {
    this.edit((s, i) => {
      s.rows[i][0][1] = Number(v);
    });
  }

  protected setBack(v: string | number): void {
    this.edit((s, i) => {
      s.rows[i][2] = [String(v)];
    });
  }

  protected step(d: 1 | -1): void {
    const i = this.store.selected()!,
      j = i + d;
    if (j >= 0 && j < this.store.state().rows.length) this.store.select(j);
  }
}
