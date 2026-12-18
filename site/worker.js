// Runs OpenSCAD (WebAssembly) off the main thread. One fresh instance per job keeps memory
// predictable: OpenSCAD's main() is not designed to be called twice in the same process.
import { createOpenSCAD } from "https://cdn.jsdelivr.net/npm/openscad-wasm@0.0.4/openscad.js";

const files = {};      // name -> string | Uint8Array, fetched once
async function load(name, binary = false) {
  if (!files[name]) {
    const r = await fetch(name.startsWith("fonts/") ? name : `scad/${name}`);
    if (!r.ok) throw new Error(`could not load ${name}`);
    files[name] = binary ? new Uint8Array(await r.arrayBuffer()) : await r.text();
  }
  return files[name];
}

function defines(params) {
  // Turn {key: value} into OpenSCAD -D arguments. Strings are quoted, arrays/booleans/numbers raw.
  return Object.entries(params).flatMap(([k, v]) => {
    let s;
    if (typeof v === "string") s = JSON.stringify(v);
    else if (Array.isArray(v)) s = JSON.stringify(v);
    else s = String(v);
    return ["-D", `${k}=${s}`];
  });
}

// One job at a time: each holds a whole OpenSCAD instance in memory.
let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(() => run(data)); };

let backendFlag = ["--backend=manifold"];   // dropped if this build doesn't know the option

async function run(data) {
  const { id, params, logoSvg } = data;
  const log = [];
  try {
    const inst = await createOpenSCAD({ noInitialRun: true, print: (t) => log.push(t), printErr: (t) => log.push(t) });
    const os = inst.getInstance();
    for (const f of ["rack-lib.scad", "rack-frame.scad"]) os.FS.writeFile(`/${f}`, await load(f));
    os.FS.writeFile("/LiberationSans-Bold.ttf", await load("fonts/LiberationSans-Bold.ttf", true));
    // Register the font, then pull in the real file.
    os.FS.writeFile("/main.scad", 'use <LiberationSans-Bold.ttf>\ninclude <rack-frame.scad>\n');
    const p = { ...params };
    if (logoSvg) { os.FS.writeFile("/logo.svg", logoSvg); p.logo_svg = "/logo.svg"; }
    const t0 = performance.now();
    let rc = os.callMain(["/main.scad", "-o", "/out.stl", "--export-format=binstl", ...backendFlag, ...defines(p)]);
    if (rc !== 0 && backendFlag.length && log.some((l) => /backend|unrecogni[sz]ed|unknown option/i.test(l))) {
      backendFlag = [];                       // older build: retry once with the default renderer
      return run(data);
    }
    const ms = Math.round(performance.now() - t0);
    let stl = null;
    try { stl = os.FS.readFile("/out.stl", { encoding: "binary" }); } catch { /* no output: see log */ }
    const errors = log.filter((l) => /ERROR|Assertion/.test(l)).map(cleanError);
    const bom = (log.find((l) => l.includes('"BOM ')) || "").replace(/^.*ECHO: "?|"$/g, "");
    const empty = log.some((l) => /top level object is empty/i.test(l));
    if (stl) self.postMessage({ id, ok: true, stl, ms, bom, errors }, [stl.buffer]);
    else if (empty && !errors.length) self.postMessage({ id, ok: true, stl: null, bom, errors });
    else self.postMessage({ id, ok: false, errors: errors.length ? errors : [`OpenSCAD exited with ${rc}`], log: log.slice(-20), bom });
  } catch (e) {
    self.postMessage({ id, ok: false, errors: [String(e.message || e)], log: log.slice(-20) });
  }
}

// "ERROR: Assertion '...' failed: "PC too wide..." in file ..." -> "PC too wide..."
function cleanError(line) {
  const m = line.match(/failed: "([^"]+)"/);
  return m ? m[1] : line.replace(/^ERROR:\s*/, "");
}
