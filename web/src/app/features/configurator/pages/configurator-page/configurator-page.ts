import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { GROUPS, issueCount, usedU } from '../../models/rack';
import { RackStore } from '../../services/rack-store';
import { type View, ViewerService } from '../../services/viewer';
import { InspectorComponent } from '../../components/inspector/inspector';
import { IssueListComponent } from '../../components/issue-list/issue-list';
import { OptionsComponent } from '../../components/options/options';
import { PartsComponent } from '../../components/parts/parts';
import { PickerComponent } from '../../components/picker/picker';
import { StackComponent } from '../../components/stack/stack';

/** The rack configurator: stack on the left, the 3D stage, options or the selected U on the right. */
@Component({
  selector: 'app-configurator-page',
  imports: [
    InspectorComponent,
    IssueListComponent,
    OptionsComponent,
    PartsComponent,
    PickerComponent,
    StackComponent,
  ],
  providers: [RackStore, ViewerService],
  host: { '(window:keydown)': 'onKey($event)' },
  templateUrl: './configurator-page.html',
})
export class ConfiguratorPageComponent {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('viewer');
  private readonly picker = viewChild.required(PickerComponent);
  private readonly viewer = inject(ViewerService);
  protected readonly store = inject(RackStore);
  protected readonly groups = GROUPS;
  protected readonly views: [View, string][] = [
    ['iso', '3D'],
    ['front', 'Front'],
    ['side', 'Side'],
    ['top', 'Top'],
    ['back', 'Back'],
  ];
  protected readonly view = signal<View>('iso');
  protected readonly shareLabel = signal('Copy link');
  protected readonly used = computed(() => usedU(this.store.state()));
  protected readonly errorCount = computed(
    () => this.store.issues().filter((x) => x.level === 'error').length,
  );
  protected readonly partsCount = computed(() => this.store.parts().reduce((a, p) => a + p.qty, 0));
  protected readonly issueText = computed(() => issueCount(this.store.issues()));
  protected readonly sizeText = computed(() => {
    const s = this.viewer.size(),
      st = this.store.state();
    return `${s ? `${Math.round(s[0])} × ${Math.round(s[1])} × ${Math.round(s[2])} mm outside · ` : ''}${this.used()} of ${st.rack_u} U used`;
  });

  constructor() {
    effect(() => this.viewer.recolor(this.store.state().colors));
    afterNextRender(() => {
      this.viewer.attach(this.canvas().nativeElement, (z) => this.store.pickAt(z));
      this.store.start();
    });
    inject(DestroyRef).onDestroy(() => this.viewer.destroy());
  }

  /** Keys: ↑/↓ steps through U, Alt+↑/↓ moves the selected U, Delete empties it, Esc deselects, ⌘Z undoes. */
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target?.matches?.('input, select, textarea')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) this.store.redo();
      else this.store.undo();
      return;
    }
    const sel = this.store.selected();
    if (sel === null || !target?.closest?.('#grid')) {
      if (e.key === 'Escape' && sel !== null) this.store.select(sel);
      return;
    }
    const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    const j = sel + step;
    if (step && j >= 0 && j < this.store.state().rows.length) {
      e.preventDefault();
      if (e.altKey) this.store.drop({ kind: 'row', i: sel }, j, 0);
      else this.store.select(j);
      setTimeout(() => document.getElementById(`u-${j}`)?.focus());
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.store.clearRow(sel);
    } else if (e.key === 'Escape') this.store.select(sel);
  }

  protected openPicker(): void {
    this.picker().toggle();
  }

  protected setView(v: View): void {
    this.view.set(v);
    this.viewer.frameCamera(v);
  }

  protected issueClick(): void {
    const x = this.store.issues().find((y) => y.i !== null);
    const sel = this.store.selected();
    if (x) {
      if (sel !== x.i) this.store.select(x.i);
    } else {
      if (sel !== null) this.store.select(sel);
      setTimeout(() => document.getElementById('issues')?.scrollIntoView({ block: 'nearest' }));
    }
  }

  protected async share(): Promise<void> {
    const href = this.store.saveLink();
    try {
      await navigator.clipboard.writeText(href);
      this.shareLabel.set('Link copied');
    } catch {
      this.shareLabel.set('Copy it from the address bar');
    }
    setTimeout(() => this.shareLabel.set('Copy link'), 2500);
  }

  protected async logoFile(input: HTMLInputElement): Promise<void> {
    const f = input.files?.[0];
    if (!f) return;
    if (f.size > 200 * 1024) {
      this.store.modelErrors.set([
        `${f.name} is ${Math.round(f.size / 1024)} KB: the logo SVG must be under 200 KB.`,
      ]);
      input.value = '';
      return;
    }
    this.store.setLogo(await f.text());
  }

  protected clearLogo(input: HTMLInputElement): void {
    input.value = '';
    this.store.setLogo(null);
  }

  protected undoToast(): void {
    this.store.undo();
    this.store.toast.set(null);
  }
}
