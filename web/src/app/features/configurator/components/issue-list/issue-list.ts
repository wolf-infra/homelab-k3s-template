import { Component, inject, input } from '@angular/core';

import { type Issue, rowAt, ZONE_NAMES } from '../../models/rack';
import { RackStore } from '../../services/rack-store';

/** Issue cards: where, what, and a Fix (or Show) button. */
@Component({
  selector: 'app-issue-list',
  host: { class: 'issues' },
  template: `
    @for (x of issues(); track $index) {
      <div class="issue" [class]="x.level">
        <span class="where">{{ where(x) }}</span>
        <p>{{ x.msg }}</p>
        @if (x.fix) {
          <button type="button" class="btn sm" (click)="store.fix(x)">Fix</button>
        } @else if (x.i !== null && x.i !== store.selected()) {
          <button type="button" class="btn sm" (click)="store.select(x.i)">Show</button>
        }
      </div>
    }
  `,
})
export class IssueListComponent {
  protected readonly store = inject(RackStore);
  readonly issues = input.required<Issue[]>();

  protected where(x: Issue): string {
    if (x.i === null) return 'Rack';
    return `U${rowAt(this.store.state(), x.i) + 1}${x.zone !== null ? ' · ' + ZONE_NAMES[x.zone] : ''}`;
  }
}
