import { Component, input, output } from '@angular/core';

export type SegOption = [key: string | number, label: string];

/** A segmented control: one pressed button out of a few. Styled by `.seg` in styles/_site.scss. */
@Component({
  selector: 'ui-seg',
  host: {
    class: 'seg',
    role: 'group',
    '[class.grow]': 'options().length <= 3',
    '[attr.aria-label]': 'label()',
  },
  template: `
    @for (o of options(); track o[0]; let n = $index) {
      <button
        type="button"
        [id]="ids() + '-' + n"
        [attr.aria-pressed]="String(o[0]) === String(value())"
        (click)="pick.emit(o[0])"
      >
        {{ o[1] }}
      </button>
    }
  `,
})
export class SegComponent {
  protected readonly String = String;
  readonly label = input.required<string>();
  readonly options = input.required<SegOption[]>();
  readonly value = input.required<unknown>();
  /** Button ids are `${ids}-${index}`. */
  readonly ids = input.required<string>();
  readonly pick = output<string | number>();
}
