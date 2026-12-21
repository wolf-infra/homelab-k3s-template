import { Injectable } from '@angular/core';

import type { ScadResult } from '../models/scad';

/** A queue of OpenSCAD jobs on a web worker. The worker is recycled every few jobs to free wasm memory. */
@Injectable({ providedIn: 'root' })
export class OpenscadService {
  private worker: Worker | null = null;
  private jobId = 0;
  private jobsOnWorker = 0;
  private readonly pending = new Map<number, (r: ScadResult) => void>();

  run(params: Record<string, unknown>, logoSvg: string | null): Promise<ScadResult> {
    if (this.worker && this.jobsOnWorker >= 8 && this.pending.size === 0) {
      this.worker.terminate(); // free wasm memory
      this.worker = null;
    }
    const worker = (this.worker ??= this.start());
    this.jobsOnWorker++;
    return new Promise((resolve) => {
      const id = ++this.jobId;
      this.pending.set(id, resolve);
      worker.postMessage({ id, params, logoSvg });
    });
  }

  private start(): Worker {
    const w = new Worker(new URL('./openscad.worker', import.meta.url), { type: 'module' });
    this.jobsOnWorker = 0;
    w.onmessage = ({ data }: MessageEvent<ScadResult>) => {
      this.pending.get(data.id!)?.(data);
      this.pending.delete(data.id!);
    };
    w.onerror = (e) => {
      for (const r of this.pending.values())
        r({ ok: false, errors: [e.message || 'OpenSCAD failed to load'] });
      this.pending.clear();
      this.worker = null;
    };
    return w;
  }
}
