import { Injectable, computed, inject, signal } from '@angular/core';

import {
  type Back,
  type Issue,
  type OptionKey,
  type Part,
  type RackState,
  GROUPS,
  SHORT,
  applyPreset,
  defaultRow,
  emptyRow,
  filament,
  initialState,
  isDevice,
  linkSearch,
  normalize,
  partsList,
  rowAt,
  scadParams,
  slug,
  span,
  validate,
  ZONE_NAMES,
} from '../models/rack';
import { OpenscadService } from './openscad';
import { ViewerService } from './viewer';

/** What is being dragged: a catalogue card, a whole U, or one zone of a U. */
export type Drag =
  | { kind: 'device'; k: string }
  | { kind: 'row'; i: number }
  | { kind: 'zone'; i: number; z: number };

/**
 * The configurator's state and everything that changes it: rows, options, selection, undo/redo,
 * the share link, and the render pipeline (OpenSCAD worker -> 3D view). Provided by the page.
 */
@Injectable()
export class RackStore {
  private readonly openscad = inject(OpenscadService);
  private readonly viewer = inject(ViewerService);
  private past: string[] = [];
  private future: string[] = [];
  private lastSnap: string | null = null;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private renderTimer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private readonly done: Record<string, { key: string; bom: string; errors: string[] }> = {}; // group -> its last render
  private cancelZip = false;
  private readonly renderBlocked = signal(false); // OpenSCAD reported errors

  readonly state = signal<RackState>(initialState(location.search));
  /** Row index of the selected U, kept out of the saved state. */
  readonly selected = signal<number | null>(null);
  readonly logoSvg = signal<string | null>(null);
  readonly fast = signal(false);
  readonly shown = signal(new Set(GROUPS.map(([g]) => g)));
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  readonly toast = signal<{ msg: string; canUndo: boolean } | null>(null);
  readonly status = signal<{ text: string; cls: string }>({ text: 'Loading OpenSCAD…', cls: '' });
  readonly modelErrors = signal<string[]>([]);
  readonly bom = signal('–');
  readonly zipLabel = signal<string | null>(null); // null: idle
  readonly issues = computed(() => validate(this.state()));
  readonly parts = computed(() => partsList(this.state()));
  /** The configuration won't print: downloads are off until it does. */
  readonly blocked = computed(
    () => this.renderBlocked() || this.issues().some((x) => x.level === 'error'),
  );
  dragging: Drag | null = null;

  constructor() {
    this.snapshot();
  }

  // ---- changes -----------------------------------------------------------------------------
  /** Change a copy of the state, then normalize, save the link, record undo, re-render. */
  update(fn: (s: RackState) => void, opts: { record?: boolean; render?: boolean } = {}): void {
    const s = structuredClone(this.state());
    fn(s);
    this.commit(s, opts.record !== false, opts.render !== false);
  }

  setOption(key: OptionKey, value: unknown): void {
    this.update((s) => {
      if (key === 'preset') applyPreset(s, String(value));
      else (s as unknown as Record<string, unknown>)[key] = value;
    });
  }

  select(i: number | null): void {
    this.selected.set(i === this.selected() ? null : i);
    this.highlight();
  }

  addDevice(k: string): void {
    const sel = this.selected();
    let at = -1;
    this.update((s) => {
      at =
        sel !== null && s.rows[sel]?.[0][0] === 'empty'
          ? sel
          : s.rows.findIndex((r) => r[0][0] === 'empty');
      if (at >= 0) s.rows[at] = defaultRow(s, k, s.rows[at][2]);
      else {
        s.rows.push(defaultRow(s, k));
        at = s.rows.length - 1;
      }
    });
    this.selected.set(at);
    this.highlight();
    this.showToast(`Added ${SHORT[k]} at U${rowAt(this.state(), at) + 1}`);
  }

  addU(): void {
    this.update((s) => {
      s.rack_u = Math.min(16, s.rack_u + 1);
    });
    this.showToast(`The rack is ${this.state().rack_u}U`);
  }

  clearRow(i: number): void {
    const k = SHORT[this.state().rows[i][0][0]];
    this.update((s) => {
      s.rows[i] = emptyRow(s);
    });
    this.showToast(`Cleared ${k}`);
  }

  duplicateRow(i: number): void {
    const k = SHORT[this.state().rows[i][0][0]];
    this.update((s) => {
      const c = structuredClone(s.rows[i]);
      if (isDevice(c[0][0])) c[0][1] = '';
      s.rows.splice(i + 1, 0, c);
    });
    this.showToast(`Duplicated ${k}`);
  }

  setFront(i: number, k: string): void {
    this.update((s) => {
      const b: Back = s.rows[i][2];
      s.rows[i] = k === 'empty' ? [['empty'], ['none'], b] : defaultRow(s, k, b);
    });
  }

  fix(x: Issue): void {
    if (!x.fix) return;
    this.update(x.fix);
    this.showToast('Fixed');
  }

  startDrag(e: DragEvent, d: Drag): void {
    this.dragging = d;
    if (!e.dataTransfer) return;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify(d));
    document.body.classList.add('dragging', `drag-z${d.kind === 'zone' ? d.z : 0}`);
  }

  endDrag(): void {
    this.dragging = null;
    document.body.classList.remove('dragging', 'drag-z0', 'drag-z1', 'drag-z2');
  }

  canDrop(i: number, z: number): boolean {
    const d = this.dragging;
    if (!d) return false;
    if (d.kind === 'device') return z === 0;
    if (d.kind === 'row') return z === 0 && d.i !== i;
    return d.kind === 'zone' && d.z === z && d.i !== i;
  }

  /** A device (or its U label) moves the whole U, back included; a catalogue card fills a U with that device and its defaults. */
  drop(d: Drag, i: number, z: number): void {
    const s0 = this.state(),
      at = `U${rowAt(s0, i) + 1}`;
    let msg: string;
    if (d.kind === 'device') {
      this.update((s) => {
        s.rows[i] = defaultRow(s, d.k, s.rows[i][2]);
      });
      msg = `Added ${SHORT[d.k]} at ${at}`;
    } else if (d.kind === 'row') {
      msg = `Moved ${SHORT[s0.rows[d.i][0][0]] || 'the U'} from U${rowAt(s0, d.i) + 1} to ${at}`;
      this.update((s) => {
        [s.rows[d.i], s.rows[i]] = [s.rows[i], s.rows[d.i]];
      }); // the whole U: front, middle and back
    } else {
      this.update((s) => {
        const a = s.rows[d.i],
          b = s.rows[i];
        [a[z], b[z]] = [b[z], a[z]] as [never, never];
      });
      msg = `Moved the ${ZONE_NAMES[z]} part to ${at}`;
    }
    this.selected.set(i);
    this.highlight();
    this.showToast(msg);
  }

  setLogo(svg: string | null): void {
    this.logoSvg.set(svg);
    this.update(() => undefined);
  }

  setShown(group: string, on: boolean): void {
    const next = new Set(this.shown());
    if (on) next.add(group);
    else next.delete(group);
    this.shown.set(next);
    this.viewer.setVisible(group, on);
    void this.renderPreview();
  }

  setFast(on: boolean): void {
    this.fast.set(on);
    void this.renderPreview();
  }

  /** Map a click height on the 3D rack to a U and select it; a miss deselects. */
  pickAt(z: number | null): void {
    const sel = this.selected();
    if (z === null) {
      if (sel !== null) this.select(sel);
      return;
    }
    const s = this.state(),
      k = Math.floor(z / 44.45);
    const i = s.rows.findIndex((row, j) => k >= rowAt(s, j) && k < rowAt(s, j) + span(s, row));
    if (i >= 0 && i !== sel) this.select(i);
  }

  highlight(): void {
    const s = this.state(),
      i = this.selected();
    this.viewer.highlight(i === null || !s.rows[i] ? null : [rowAt(s, i), span(s, s.rows[i])]);
  }

  // ---- undo / redo ---------------------------------------------------------------------------
  undo(): void {
    if (!this.past.length) return;
    this.future.push(this.lastSnap!);
    this.restore(this.past.pop()!);
  }

  redo(): void {
    if (!this.future.length) return;
    this.past.push(this.lastSnap!);
    this.restore(this.future.pop()!);
  }

  showToast(msg: string, canUndo = true): void {
    this.toast.set({ msg, canUndo });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 5000);
  }

  // ---- render pipeline ---------------------------------------------------------------
  /** Render each shown group that changed since its last render; on failure keep the last good mesh. */
  async renderPreview(): Promise<void> {
    const gen = ++this.generation;
    const s = this.state(),
      fast = this.fast(),
      logo = this.logoSvg();
    const key = JSON.stringify(scadParams(s, { detail: !fast })) + (logo ? logo.length : '');
    if (this.issues().some((x) => x.level === 'error')) return this.report([], ''); // the site knows already: no need to ask OpenSCAD
    const groups = GROUPS.filter(([g]) => this.shown().has(g) && this.done[g]?.key !== key);
    for (const [n, [g, label]] of groups.entries()) {
      this.status.set({
        text: `Rendering ${label.toLowerCase()} (${n + 1} of ${groups.length})…`,
        cls: 'busy',
      });
      const r = await this.openscad.run(
        scadParams(s, { part: `preview-${g}`, detail: !fast }),
        logo,
      );
      if (gen !== this.generation) return; // a newer change superseded this render
      if (r.ok) this.viewer.setMesh(g, r.stl);
      this.done[g] = { key, bom: r.bom || '', errors: r.errors || [] };
      if (!this.viewer.framed && r.ok) this.viewer.frameCamera();
    }
    const current = GROUPS.map(([g]) => this.done[g]).filter((d) => d?.key === key);
    this.report(
      [...new Set(current.flatMap((d) => d.errors))],
      current.map((d) => d.bom).find(Boolean) || '',
    );
  }

  async downloadPart(p: Part): Promise<void> {
    const r = await this.openscad.run(
      scadParams(this.state(), { ...p.params, detail: true }),
      this.logoSvg(),
    );
    if (r.ok && r.stl)
      save(
        new Blob([r.stl as Uint8Array<ArrayBuffer>], { type: 'model/stl' }),
        `${slug(p.name)}.stl`,
      );
    else
      this.modelErrors.set(
        r.errors?.length ? r.errors : [`${p.name}: nothing to print with these options`],
      );
  }

  /** Every part into one zip, one folder per filament. A second call stops the run. */
  async downloadZip(): Promise<void> {
    if (this.zipLabel() !== null) {
      this.cancelZip = true;
      this.zipLabel.set('Stopping…');
      return;
    }
    const { default: JSZip } = await import('jszip');
    const s = this.state(),
      logo = this.logoSvg(),
      list = partsList(s),
      zip = new JSZip(),
      failed: string[] = [];
    this.cancelZip = false;
    for (const [i, p] of list.entries()) {
      if (this.cancelZip) break;
      this.zipLabel.set(`Rendering ${i + 1} of ${list.length}… (click to stop)`);
      const r = await this.openscad.run(scadParams(s, { ...p.params, detail: true }), logo);
      if (r.ok && r.stl)
        zip.file(
          `${filament(p)}/${String(i + 1).padStart(2, '0')}-${slug(p.name)}-x${p.qty}.stl`,
          r.stl,
        );
      else failed.push(`${p.name}: ${(r.errors || ['no output']).join('; ')}`);
    }
    if (this.cancelZip) {
      this.zipLabel.set(null);
      this.status.set({ text: 'Download stopped', cls: '' });
      return;
    }
    if (failed.length) {
      this.modelErrors.set(failed);
      zip.file('FAILED.txt', `These parts did not render and are missing:\n${failed.join('\n')}\n`);
    }
    if (logo) zip.file('logo.svg', logo);
    zip.file('config.json', JSON.stringify(s, null, 2));
    zip.file(
      'README.txt',
      `Rack parts, one folder per filament (frame, panel, insert, any). Quantities are in the file names (-xN).\nHardware: ${this.bom()}\nConfiguration: config.json${failed.length ? '\nSome parts are missing: see FAILED.txt' : ''}\n`,
    );
    save(await zip.generateAsync({ type: 'blob' }), 'rack-parts.zip');
    this.zipLabel.set(null);
  }

  /** Put the configuration in the address bar and return the full link. */
  saveLink(): string {
    history.replaceState(null, '', linkSearch(this.state()));
    return location.href;
  }

  /** The first render after the page loads. */
  start(): void {
    this.renderTimer = setTimeout(() => void this.renderPreview(), 0);
  }

  private commit(s: RackState, record: boolean, render: boolean, fromHistory = false): void {
    normalize(s);
    this.state.set(s);
    const sel = this.selected();
    if (sel !== null && sel >= s.rows.length) this.selected.set(null);
    this.highlight();
    this.saveLink(); // the address only carries a configuration once you change something
    if (record && !fromHistory) this.snapshot();
    if (render) {
      clearTimeout(this.renderTimer);
      this.renderTimer = setTimeout(() => void this.renderPreview(), 400);
    }
  }

  private snapshot(): void {
    const s = JSON.stringify(this.state());
    if (this.lastSnap && s !== this.lastSnap) {
      this.past.push(this.lastSnap);
      if (this.past.length > 100) this.past.shift();
      this.future = [];
    }
    this.lastSnap = s;
    this.syncHistory();
  }

  private restore(snap: string): void {
    this.lastSnap = snap;
    this.commit(JSON.parse(snap), false, true, true);
    this.syncHistory();
  }

  private syncHistory(): void {
    this.canUndo.set(this.past.length > 0);
    this.canRedo.set(this.future.length > 0);
  }

  private report(modelErrors: string[], bom: string): void {
    this.renderBlocked.set(modelErrors.length > 0);
    this.modelErrors.set(modelErrors);
    if (bom) this.bom.set(bom.replace(/^BOM \d+U: /, ''));
    const blocked = this.blocked();
    this.status.set({
      text: blocked
        ? 'Won’t print: see the issues'
        : this.fast()
          ? 'Fast preview'
          : 'Ready to print',
      cls: blocked ? 'bad' : '',
    });
  }
}

function save(blob: Blob, name: string): void {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: name,
  });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
