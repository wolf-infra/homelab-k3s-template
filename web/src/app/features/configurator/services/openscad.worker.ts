/// <reference lib="webworker" />
// Runs OpenSCAD (WebAssembly) off the main thread. One fresh instance per job keeps memory
// predictable: OpenSCAD's main() is not designed to be called twice in the same process.
// openscad.js, the .scad files and the font are in public/ (scripts/copy-assets.js), not bundled.
import type { ScadJob, ScadResult } from '../models/scad';

interface OpenScadFS {
  writeFile(path: string, data: string | Uint8Array): void;
  readFile(path: string, opts: { encoding: 'binary' }): Uint8Array;
}
interface OpenScadModule {
  createOpenSCAD(opts: {
    noInitialRun: boolean;
    print: (t: string) => void;
    printErr: (t: string) => void;
  }): Promise<{
    getInstance(): { FS: OpenScadFS; callMain(args: string[]): number };
  }>;
}

const at = (path: string) => new URL(path, self.location.href).href;
let openscad: Promise<OpenScadModule> | null = null;
const files: Record<string, string | Uint8Array> = {}; // name -> contents, fetched once
async function load(name: string, binary = false): Promise<string | Uint8Array> {
  if (!files[name]) {
    const r = await fetch(at(name.startsWith('fonts/') ? name : `scad/${name}`));
    if (!r.ok) throw new Error(`could not load ${name}`);
    files[name] = binary ? new Uint8Array(await r.arrayBuffer()) : await r.text();
  }
  return files[name];
}

/** Turn {key: value} into OpenSCAD -D arguments. Strings are quoted, arrays/booleans/numbers raw. */
function defines(params: Record<string, unknown>): string[] {
  return Object.entries(params).flatMap(([k, v]) => [
    '-D',
    `${k}=${typeof v === 'string' || Array.isArray(v) ? JSON.stringify(v) : String(v)}`,
  ]);
}

// One job at a time: each holds a whole OpenSCAD instance in memory.
let queue = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<ScadJob>) => {
  queue = queue.then(() => run(data));
};

let backendFlag = ['--backend=manifold']; // dropped if this build doesn't know the option
const post = (r: ScadResult, transfer: Transferable[] = []) => self.postMessage(r, transfer);

async function run(data: ScadJob): Promise<void> {
  const { id, params, logoSvg } = data;
  const log: string[] = [];
  try {
    openscad ??= import(/* @vite-ignore */ at('openscad/openscad.js')) as Promise<OpenScadModule>;
    const { createOpenSCAD } = await openscad;
    const inst = await createOpenSCAD({
      noInitialRun: true,
      print: (t) => log.push(t),
      printErr: (t) => log.push(t),
    });
    const os = inst.getInstance();
    for (const f of ['rack-lib.scad', 'rack-frame.scad']) os.FS.writeFile(`/${f}`, await load(f));
    os.FS.writeFile('/LiberationSans-Bold.ttf', await load('fonts/LiberationSans-Bold.ttf', true));
    // Register the font, then pull in the real file.
    os.FS.writeFile('/main.scad', 'use <LiberationSans-Bold.ttf>\ninclude <rack-frame.scad>\n');
    const p = { ...params };
    if (logoSvg) {
      os.FS.writeFile('/logo.svg', logoSvg);
      p['logo_svg'] = '/logo.svg';
    }
    const t0 = performance.now();
    const rc = os.callMain([
      '/main.scad',
      '-o',
      '/out.stl',
      '--export-format=binstl',
      ...backendFlag,
      ...defines(p),
    ]);
    if (
      rc !== 0 &&
      backendFlag.length &&
      log.some((l) => /backend|unrecogni[sz]ed|unknown option/i.test(l))
    ) {
      backendFlag = []; // older build: retry once with the default renderer
      return run(data);
    }
    const ms = Math.round(performance.now() - t0);
    let stl: Uint8Array | null = null;
    try {
      stl = os.FS.readFile('/out.stl', { encoding: 'binary' });
    } catch {
      /* no output: see log */
    }
    const errors = log.filter((l) => /ERROR|Assertion/.test(l)).map(cleanError);
    const bom = (log.find((l) => l.includes('"BOM ')) || '').replace(/^.*ECHO: "?|"$/g, '');
    const empty = log.some((l) => /top level object is empty/i.test(l));
    if (stl) post({ id, ok: true, stl, ms, bom, errors }, [stl.buffer]);
    else if (empty && !errors.length) post({ id, ok: true, stl: null, bom, errors });
    else
      post({
        id,
        ok: false,
        errors: errors.length ? errors : [`OpenSCAD exited with ${rc}`],
        log: log.slice(-20),
        bom,
      });
  } catch (e) {
    openscad = null; // retry the import on the next job
    post({ id, ok: false, errors: [String((e as Error).message || e)], log: log.slice(-20) });
  }
}

// "ERROR: Assertion '...' failed: "PC too wide..." in file ..." -> "PC too wide..."
function cleanError(line: string): string {
  const m = line.match(/failed: "([^"]+)"/);
  return m ? m[1] : line.replace(/^ERROR:\s*/, '');
}
