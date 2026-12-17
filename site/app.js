// Rack configurator: options -> OpenSCAD (in a worker) -> three.js preview + STL downloads.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";

// ---- options (keys and defaults mirror rack-lib.scad) -----------------------------
const DEVICES = {
  "hp-mini": "HP EliteDesk / ProDesk Mini", "lenovo-tiny": "Lenovo ThinkCentre Tiny",
  "dell-micro": "Dell OptiPlex Micro", nuc: "Intel / ASUS NUC", pi: "Raspberry Pi 4 / 5 (case)",
  sg108e: "TP-Link TL-SG108E switch (ports front)", custom: "Custom size",
  keystone: "Keystone patch panel (8 ports)", blank: "Honeycomb blank", empty: "Leave free",
};
const PANELS = ["blank", "empty", "keystone"];   // layout items without a device (is_panel in rack-lib.scad)
const DEVICE_H = { "hp-mini": 34, "lenovo-tiny": 34.5, "dell-micro": 36, nuc: 54, pi: 30, sg108e: 25 }; // heights, as in rack-lib.scad

const SCHEMA = [
  { group: "Design" },
  { key: "preset", label: "Look", type: "select", def: "classic", options: {
    classic: "Classic: framed faceplates, graded hexagons", monolith: "Monolith: minimal, louvres, quiet logo",
    studio: "Studio: soft radii, circle vents" } },
  { group: "Printer and size" },
  { key: "printer", label: "Printer", type: "select", def: "mega-pro", options: {
    "mega-pro": "Anycubic Mega Pro (210 mm)", ender3: "Creality Ender 3 (220 mm)",
    "prusa-mk4": "Prusa MK4 (250 × 210 mm)", bambu: "Bambu Lab A1 / P1S / X1 (256 mm)", custom: "Custom bed" } },
  { key: "custom_bed", label: "Custom bed x, y, z (mm)", type: "vec3", def: [210, 210, 205], when: (s) => s.printer === "custom" },
  { key: "standard", label: "Rack width", type: "select", def: "narrow", options: {
    narrow: "Narrow (fits any bed from 210 mm)", "10inch": "EIA 10-inch (needs a 256 mm bed)" } },
  { key: "rack_u", label: "Height (U)", type: "number", def: 8, min: 2, max: 16, step: 1 },
  { key: "rack_d", label: "Depth (mm)", type: "number", def: 230, min: 160, max: 240, step: 5,
    help: "Front of the front posts to the back of the rear posts." },
  { group: "Look" },
  { key: "colors", label: "Filament colours", type: "colors", def: { frame: "#ECE6D8", panel: "#3E4247", insert: "#F2F0EA" } },
  { key: "vents", label: "Vent style", type: "select", def: "grade", options: {
    grade: "Grade: openings shrink into dimples", radial: "Radial", fade: "Fade from a corner", band: "Band",
    full: "Full grill", solid: "Solid" } },
  { key: "pattern", label: "Vent shape", type: "select", def: "hex", options: {
    hex: "Hexagon", circle: "Circle", slot: "Slot", louvre: "Louvre", diamond: "Diamond", flute: "Fluted" } },
  { key: "hex_d", label: "Cell size (mm)", type: "range", def: 9, min: 6, max: 14, step: 0.5 },
  { key: "fade_cut", label: "Open area", type: "range", def: 0.62, min: 0.3, max: 0.9, step: 0.02 },
  { key: "top_style", label: "Top plate", type: "select", def: "grill-logo", options: {
    "grill-logo": "Grill with logo", logo: "Solid with logo", minimal: "Solid, small engraved logo", honeycomb: "Grill, no logo" } },
  { key: "logo_text", label: "Logo text", type: "text", def: "HOMELAB" },
  { key: "front_logo", label: "Logo on the top front blank too", type: "toggle", def: false },
  { key: "medallion", label: "Logo frame", type: "select", def: "pill", options: { pill: "Pill", rounded: "Rounded rectangle", circle: "Circle", none: "None" } },
  { key: "front_text", label: "Name on the top frame", type: "text", def: "" },
  { key: "u_numbers", label: "U numbers on the post", type: "toggle", def: true },
  { group: "Faceplates" },
  { key: "window_style", label: "Device window", type: "select", def: "open", options: { open: "Open", grill: "Honeycomb grill" } },
  { key: "nameplates", label: "Name tags (white stencil inserts)", type: "toggle", def: true },
  { key: "led_strip", label: "Status light strip (light bars)", type: "toggle", def: true },
  { key: "window_align", label: "Window side", type: "select", def: "right", options: { right: "Right", left: "Left" }, when: (s) => s.nameplates },
  { key: "custom_device", label: "Custom device w, d, h (mm)", type: "vec3", def: [150, 150, 40],
    when: (s) => s.layout.some((r) => r[0] === "custom") },
  { key: "switch_tray", label: "Switch tray at the back of the top U", type: "toggle", def: true },
  { key: "fill_blanks", label: "Fill unused U with blanks", type: "toggle", def: true },
  { group: "Sides and airflow" },
  { key: "side", label: "Side panels", type: "select", def: "magnet", options: {
    magnet: "Lift-off (magnets)", none: "None (open frame)" } },
  { key: "side_vents", label: "Side vents", type: "select", def: "all", options: { lower: "Lower panel only", all: "Every panel", none: "None" },
    when: (s) => s.side !== "none" },
  { key: "fan", label: "Fan", type: "select", def: "none", options: { none: "No fan", base: "140 mm intake in the base" } },
  { key: "filters", label: "Dust filter frames", type: "toggle", def: false },
  { key: "feet_h", label: "Feet (mm)", type: "range", def: 0, min: 0, max: 30, step: 1, help: "Use 15–18 mm with a base fan." },
  { key: "feet_inset", label: "Feet set back (mm)", type: "range", def: 0, min: 0, max: 10, step: 1, help: "6 mm leaves a shadow gap: the rack floats." },
  { key: "rear", label: "Rear", type: "select", def: "open", options: { open: "Open (recommended)", cover: "Covered (fully enclosed)" } },
  { key: "front_screws", label: "Faceplate screws", type: "select", def: "middle", options: { middle: "2 per U (middle holes)", outer: "4 per U" } },
  { key: "rear_slots", label: "Rear cable slots (covered rear)", type: "select", def: "pieces", options: { pieces: "Bottom of every post piece", top: "Top U only" } },
];
// What each look sets (mirrors pick() in rack-lib.scad). Choosing a look resets these controls.
const PRESETS = {
  classic: { pattern: "hex", vents: "grade", top_style: "grill-logo", medallion: "pill", hex_d: 9, side_vents: "all", colors: { frame: "#ECE6D8", panel: "#3E4247" } },
  monolith: { pattern: "louvre", vents: "full", top_style: "minimal", medallion: "none", hex_d: 9, side_vents: "all", colors: { frame: "#5A5E65", panel: "#1E2023" } },
  studio: { pattern: "circle", vents: "full", top_style: "grill-logo", medallion: "rounded", hex_d: 7, side_vents: "all", colors: { frame: "#F3F1EC", panel: "#56626E" } },
};
const DEFAULT_LAYOUT = [["blank", 2], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["blank", 1]];

// ---- state -----------------------------------------------------------------------
const state = { layout: structuredClone(DEFAULT_LAYOUT) };
for (const o of SCHEMA) if (o.key) state[o.key] = structuredClone(o.def);
let logoSvg = null;
try {
  const c = new URLSearchParams(location.search).get("c");
  if (c) Object.assign(state, JSON.parse(decodeURIComponent(escape(atob(c)))));
} catch { /* ignore a broken link */ }

function scadParams(extra = {}) {
  const p = {};
  for (const o of SCHEMA) if (o.key && o.key !== "colors") p[o.key] = state[o.key];
  p.layout = state.layout.map((r) => (r[0] === "blank" || r[0] === "empty") ? [r[0], r[1] || 1] : [r[0]]);   // keystone: [k]
  p.show_sides = true;
  return { ...p, ...extra };
}

// ---- controls ------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
function renderControls() {
  const root = $("controls");
  root.innerHTML = "";
  let group;
  for (const o of SCHEMA) {
    if (o.group) { group = el("section", { className: "group" }, el("h2", {}, o.group)); root.append(group); continue; }
    if (o.when && !o.when(state)) continue;
    group.append(control(o));
  }
}
function control(o) {
  const id = `opt-${o.key}`;
  const v = state[o.key];
  // Rebuild the controls when this option shows/hides others or changes its own label.
  const on = (fn) => (e) => { fn(e); changed(["printer", "nameplates", "side", "custom_device"].includes(o.key) || o.type === "range"); };
  if (o.type === "toggle") {
    const i = el("input", { type: "checkbox", id, checked: v });
    i.addEventListener("change", on(() => { state[o.key] = i.checked; }));
    return el("label", { className: "toggle", htmlFor: id }, i, o.label);
  }
  if (o.type === "colors") {
    const f = el("input", { type: "color", id: `${id}-frame`, value: v.frame });
    const p = el("input", { type: "color", id: `${id}-panel`, value: v.panel });
    const n = el("input", { type: "color", id: `${id}-insert`, value: v.insert || "#F2F0EA" });
    f.addEventListener("input", () => { state.colors.frame = f.value; recolor(); saveLink(); });
    p.addEventListener("input", () => { state.colors.panel = p.value; recolor(); saveLink(); });
    n.addEventListener("input", () => { state.colors.insert = n.value; recolor(); saveLink(); });
    return el("div", { className: "field" }, el("span", {}, o.label),
      el("div", { className: "colors" }, el("label", {}, f, "Frame"), el("label", {}, p, "Panels"), el("label", {}, n, "Inserts")));
  }
  let input;
  if (o.type === "select") {
    input = el("select", { id }, ...Object.entries(o.options).map(([k, t]) => el("option", { value: k, selected: k === v }, t)));
    input.addEventListener("change", on(() => {
      state[o.key] = input.value;
      if (o.key === "preset") { Object.assign(state, structuredClone(PRESETS[input.value])); recolor(); renderControls(); }
    }));
  } else if (o.type === "vec3") {
    const box = el("div", { className: "colors" });
    v.forEach((n, i) => {
      const x = el("input", { type: "number", id: `${id}-${i}`, value: n, min: 10, max: 400, step: 1 });
      x.addEventListener("change", on(() => { state[o.key][i] = Number(x.value); }));
      box.append(x);
    });
    input = box;
  } else {
    input = el("input", { id, type: o.type === "range" ? "range" : o.type, min: o.min, max: o.max, step: o.step, value: v }); // value last
    input.addEventListener("change", on(() => { state[o.key] = o.type === "text" ? input.value : Number(input.value); }));
  }
  const label = el("span", {}, o.label + (o.type === "range" ? ` (${v})` : ""));
  const f = el("label", { className: "field", htmlFor: id }, label, input);
  if (o.help) f.append(el("small", {}, o.help));
  return f;
}

// ---- layout editor -------------------------------------------------------------
// Same rule as dev_u() in rack-lib.scad
function rowU(r) {
  if (PANELS.includes(r[0])) return r[0] === "keystone" ? 1 : r[1] || 1;
  const h = r[0] === "custom" ? state.custom_device[2] : DEVICE_H[r[0]];
  return Math.max(1, Math.ceil((h + 9) / 44.45));
}
// Devices whose open bezel carries a stencil name tag (1U, wide, nameplates on)
function hasTag(k) { return state.nameplates && !PANELS.includes(k) && !["sg108e", "pi", "nuc"].includes(k) && rowU([k]) === 1; }
// the hostname on row i's tag: what was typed, else node-01, node-02, ... in rack order
function tagName(i) {
  const r = state.layout[i];
  if (r && r[2]) return r[2];
  const n = state.layout.slice(0, i + 1).filter((x) => hasTag(x[0])).length;
  return `node-${String(n).padStart(2, "0")}`;
}
function renderLayout() {
  const ol = $("layout");
  ol.innerHTML = "";
  let u = 1;
  state.layout.forEach((r, i) => {
    const sel = el("select", { id: `slot-${i}`, "aria-label": `Slot ${i + 1}` },
      ...Object.entries(DEVICES).map(([k, t]) => el("option", { value: k, selected: k === r[0] }, t)));
    sel.addEventListener("change", () => { state.layout[i] = [sel.value, rowU([sel.value, 1]), r[2]]; changed(true); });
    const n = el("input", { type: "number", id: `slot-u-${i}`, min: 1, max: 4, value: rowU(r), "aria-label": "Height in U",
      disabled: !(r[0] === "blank" || r[0] === "empty") });
    n.addEventListener("change", () => { state.layout[i][1] = Number(n.value); changed(true); });
    const del = el("button", { type: "button", className: "ghost", "aria-label": `Remove slot ${i + 1}` }, "✕");
    del.addEventListener("click", () => { state.layout.splice(i, 1); changed(true); });
    const span = rowU(r);
    const name = el("input", { type: "text", id: `slot-name-${i}`, maxLength: 10, placeholder: tagName(i), value: r[2] || "",
      "aria-label": "Hostname on the name tag", hidden: !hasTag(r[0]), pattern: "[A-Za-z0-9._\\-]*", className: "hostname" });
    name.addEventListener("change", () => { state.layout[i][2] = name.value.trim(); saveLink(); renderParts(); });
    ol.append(el("li", {}, el("span", { className: "u" }, span > 1 ? `U${u}–${u + span - 1}` : `U${u}`), sel, n, name, del));
    u += span;
  });
  const used = state.layout.reduce((a, r) => a + rowU(r), 0);
  $("layout-u").textContent = `${used} of ${state.rack_u} U used`;
  $("layout-u").style.color = used > state.rack_u ? "var(--error)" : "";
}
$("add-row").addEventListener("click", () => { state.layout.push(["hp-mini"]); changed(true); });

$("logo-file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  logoSvg = await f.text();
  $("logo-clear").hidden = false;
  changed();
});
$("logo-clear").addEventListener("click", () => { logoSvg = null; $("logo-file").value = ""; $("logo-clear").hidden = true; changed(); });

// ---- OpenSCAD worker queue ---------------------------------------------------------
let worker = null, jobId = 0;
const pending = new Map();
let jobsOnWorker = 0;
function scad(params) {
  if (worker && jobsOnWorker >= 8 && pending.size === 0) { worker.terminate(); worker = null; }  // free wasm memory
  if (!worker) {
    worker = new Worker("worker.js", { type: "module" });
    jobsOnWorker = 0;
    worker.onmessage = ({ data }) => { pending.get(data.id)?.(data); pending.delete(data.id); };
    worker.onerror = (e) => {
      for (const r of pending.values()) r({ ok: false, errors: [e.message || "OpenSCAD failed to load"] });
      pending.clear(); worker = null;
    };
  }
  jobsOnWorker++;
  return new Promise((resolve) => {
    const id = ++jobId;
    pending.set(id, resolve);
    worker.postMessage({ id, params, logoSvg });
  });
}

// ---- 3D viewer ----------------------------------------------------------------------
const canvas = $("viewer");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x404044, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(-300, -500, 700);
scene.add(sun);
const meshes = {};
const loader = new STLLoader();
let framed = false;

function colorOf(group) {
  return group === "frame" ? state.colors.frame : group === "devices" ? "#1A1B1D"
    : group === "inserts" ? state.colors.insert || "#F2F0EA" : state.colors.panel;
}
function material(group) { return new THREE.MeshStandardMaterial({ color: colorOf(group), roughness: 0.75, metalness: 0.05 }); }
function recolor() { for (const [g, m] of Object.entries(meshes)) m.material.color.set(colorOf(g)); }
// What the viewer shows: each group is its own OpenSCAD render, made only while it's shown.
const GROUPS = [["frame", "Frame"], ["plates", "Top + base"], ["sides", "Side panels"], ["rear", "Rear covers"],
  ["fronts", "Faceplates"], ["inserts", "Light bars + tags"], ["rails", "Rails + trays"], ["devices", "Devices"]];
const shown = new Set(GROUPS.map(([g]) => g));
const meshKey = {};   // group -> the options its mesh was rendered with
function setMesh(group, stl) {
  if (meshes[group]) { scene.remove(meshes[group]); meshes[group].geometry.dispose(); delete meshes[group]; }
  if (!stl) return;
  const geom = loader.parse(stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength));
  geom.computeVertexNormals();
  meshes[group] = new THREE.Mesh(geom, material(group));
  meshes[group].visible = shown.has(group);
  scene.add(meshes[group]);
}
function frameCamera() {
  const box = new THREE.Box3();
  Object.values(meshes).filter((m) => m.visible).forEach((m) => box.expandByObject(m));
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
  controls.target.copy(c);
  camera.position.set(c.x - size * 0.75, c.y - size * 1.25, c.z + size * 0.6);
  framed = true;
}
function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / Math.max(r.height, 1);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas.parentElement);
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

// ---- render pipeline ---------------------------------------------------------------
let generation = 0;
async function renderPreview() {
  const gen = ++generation;
  const fast = $("fast").checked;
  const key = JSON.stringify(scadParams({ detail: !fast }));
  const groups = GROUPS.map(([g]) => g).filter((g) => shown.has(g) && meshKey[g] !== key);
  const errors = new Set();
  let bom = "";
  setStatus("Rendering…");
  $("rerender").disabled = true;
  for (const [i, g] of groups.entries()) {
    setStatus(`Rendering ${g} (${i + 1}/${groups.length})…`);
    const r = await scad(scadParams({ part: `preview-${g}`, detail: !fast }));
    if (gen !== generation) return;          // a newer change superseded this render
    (r.errors || []).forEach((e) => errors.add(e));
    if (r.bom) bom = r.bom;
    setMesh(g, r.ok ? r.stl : null);
    meshKey[g] = key;
    if (!framed && r.ok) frameCamera();
  }
  $("rerender").disabled = false;
  showErrors([...errors]);
  $("bom").textContent = bom ? bom.replace(/^BOM /, "") : "–";
  setStatus(errors.size ? "Some parts don’t fit: see the list below" : (fast ? "Fast preview (vents hidden). Untick for full detail." : "Full detail"));
}
function setStatus(t) { $("status").textContent = t; }
function showErrors(list) {
  const box = $("errors");
  box.hidden = !list.length;
  box.innerHTML = "";
  if (list.length) box.append(el("strong", {}, "This configuration won’t print as set:"), el("ul", {}, ...list.map((e) => el("li", {}, e))));
}

// ---- parts list --------------------------------------------------------------------
function segs() {
  const n = Math.ceil(state.rack_u / 4);
  return Array.from({ length: n }, (_, i) => Math.floor(state.rack_u / n) + (i < state.rack_u % n ? 1 : 0));
}
function partsList() {
  const s = segs(), list = [];
  list.push({ name: "Fit test (print first: nut slots, M6 holes, splice)", qty: 1, params: { part: "fit-test" } });
  const rails = (name, qty, device) => {
    list.push({ name: `${name}, left`, qty, params: { part: "rail", device, right: false } });
    list.push({ name: `${name}, right`, qty, params: { part: "rail", device, right: true } });
  };
  s.forEach((n, i) => {
    if (state.led_strip) {
      list.push({ name: `Post, ${n}U piece ${i + 1}, front left (strip slot, U numbers)`, qty: 1, params: { part: "post", piece: i, right: false } });
      list.push({ name: `Post, ${n}U piece ${i + 1}, rear right`, qty: 1, params: { part: "post", piece: i, right: false, front: false } });
    } else list.push({ name: `Post, ${n}U piece ${i + 1}, left`, qty: 2, params: { part: "post", piece: i, right: false } });
    list.push({ name: `Post, ${n}U piece ${i + 1}, right`, qty: 2, params: { part: "post", piece: i, right: true } });
    if (state.led_strip) list.push({ name: `Status strip carrier, ${n}U piece ${i + 1} (slides onto the post)`, qty: 1, params: { part: "strip-carrier", piece: i } });
  });
  list.push({ name: "Cross beam, top", qty: 2, params: { part: "cross-beam" } });
  list.push({ name: "Cross beam, base", qty: 2, params: { part: "cross-beam", base: true } });
  list.push({ name: "Side beam, top (grip)", qty: 2, params: { part: "side-beam", grip: true } });
  list.push({ name: "Side beam, base", qty: 2, params: { part: "side-beam", grip: false } });
  list.push({ name: "Top plate", qty: 1, params: { part: "top-plate" } });
  list.push({ name: state.fan === "base" ? "Base plate (fan)" : "Base plate", qty: 1, params: { part: "base-plate" } });
  if (state.side !== "none") s.forEach((n, i) => list.push({ name: `Side panel, ${n}U piece ${i + 1}`, qty: 2, params: { part: "side-panel", piece: i } }));
  // Nut cassettes run 1U past each splice (cas_u in rack-lib.scad)
  const starts = s.map((_, i) => s.slice(0, i).reduce((a, b) => a + b, 0));
  s.forEach((_, i) => {
    const n = (i === s.length - 1 ? state.rack_u : starts[i + 1] + 1) - (i === 0 ? 0 : starts[i] + 1);
    list.push({ name: `Nut cassette ${i + 1}, front (rack nuts, ${n}U)`, qty: 4, params: { part: "cassette", piece: i, back: false } });
    list.push({ name: `Nut cassette ${i + 1}, back (rail + side beam nuts)`, qty: 4, params: { part: "cassette", piece: i, back: true } });
  });
  // Every plate is 1U (printed on the diagonal): n U of blanks = n plates, 2U devices get one plate per U
  const counts = {}, devU = {};
  let blanks = 0;
  state.layout.forEach((r) => {
    if (r[0] === "blank") blanks += r[1] || 1;
    else if (r[0] === "keystone") counts.keystone = (counts.keystone || 0) + 1;
    else if (r[0] !== "empty") { counts[r[0]] = (counts[r[0]] || 0) + 1; devU[r[0]] = rowU(r); }
  });
  for (const [k, q] of Object.entries(counts)) {
    if (k === "keystone") {   // + a rail pair and the brick caddy (3 power bricks + the controller) behind it
      list.push({ name: "Keystone patch panel, 8 ports", qty: q, params: { part: "keystone-panel" } });
      rails("Keystone row: rail", q, "");
      list.push({ name: "Brick caddy (3 power bricks + the status light controller, behind the keystones)", qty: q, params: { part: "brick-caddy" } });
      if (state.led_strip) list.push({ name: "Keystone patch panel: light bar (white)", qty: q, params: { part: "light-bar" } });
      continue;
    }
    for (let p = 0; p < devU[k]; p++)
      list.push({ name: `${DEVICES[k]}: faceplate${devU[k] > 1 ? `, U ${p + 1} of ${devU[k]}` : ""}`, qty: q, params: { part: "device-front", device: k, piece: p } });
    if (devU[k] === 1) {   // open bezel plates: white inserts, printed separately
      if (state.led_strip) list.push({ name: `${DEVICES[k]}: light bar (white)`, qty: q, params: { part: "light-bar" } });
      if (hasTag(k)) state.layout.forEach((r, i) => {
        if (r[0] === k) list.push({ name: `${DEVICES[k]}: name tag "${tagName(i)}"`, qty: 1, params: { part: "name-tag", device: k, name: tagName(i) } });
      });
    }
    rails(`${DEVICES[k]}: rail`, q, k);
    if (!["hp-mini", "lenovo-tiny", "dell-micro"].includes(k)) list.push({ name: `${DEVICES[k]}: drop-in shelf`, qty: q, params: { part: "device-shelf", device: k } });
  }
  const used = state.layout.reduce((a, r) => a + rowU(r), 0);
  blanks += state.fill_blanks ? Math.max(0, state.rack_u - used) : 0;
  const logo = state.front_logo && state.layout.some((r) => r[0] === "blank") ? 1 : 0;   // the top blank of the topmost blank row
  if (blanks - logo) list.push({ name: "Blank, 1U", qty: blanks - logo, params: { part: "blank" } });
  if (logo) list.push({ name: "Blank, 1U with logo (print face up)", qty: 1, params: { part: "blank", logo: true } });
  if (state.switch_tray) list.push({ name: "Switch tray (TL-SG108E)", qty: 1, params: { part: "switch-tray" } });
  if (state.filters) list.push({ name: "Filter frame (top/base)", qty: 2, params: { part: "filter-retainer" } });
  if (state.feet_h > 0) list.push({ name: "Foot", qty: 4, params: { part: "foot" } });
  list.push({ name: "Corner screw cap (top frame)", qty: 4, params: { part: "cap" } });
  if (state.rear !== "cover") list.push({ name: "Cable clip (rear rack holes)", qty: 6, params: { part: "cable-clip" } });
  list.push({ name: "Optional, until you buy hardware: printed M6 screws (25)", qty: 1, params: { part: "screw-kit" } });
  list.push({ name: "Optional, until you buy hardware: printed M6 square nuts (25)", qty: 1, params: { part: "nut-kit" } });
  if (state.side === "magnet") list.push({ name: "Optional, until you buy magnets: panel pegs (25)", qty: 2, params: { part: "peg-kit" } });
  // Frame rail pairs in the U either side of every splice, or the middle two; devices there bring their own (kit_us).
  let at = 0; const deviceU = [];
  state.layout.forEach((r) => { if (!PANELS.includes(r[0])) deviceU.push(at); at += rowU(r); });
  const mid = Math.floor(state.rack_u / 2);
  const kitAt = s.length > 1 ? starts.slice(1).flatMap((j) => [j - 1, j]) : [mid - 1, mid];
  const ksU = []; at = 0;
  state.layout.forEach((r) => { if (r[0] === "keystone") ksU.push(at); at += rowU(r); });
  const kitU = kitAt.filter((k) => k >= 0 && k < state.rack_u && !deviceU.includes(k) && !ksU.includes(k));
  if (kitU.length) rails("Frame rail (keeps the empty frame stiff)", kitU.length, "");
  if (state.rear === "cover") {
    // as rear_covers() in the model: slots at the bottom of each piece and/or in the top U (no switch tray)
    const total = state.rack_u - (state.switch_tray ? 1 : 0);
    const slotted = new Set([...(state.rear_slots === "top" ? [] : starts), ...(state.switch_tray ? [] : [state.rack_u - 1])]).size;
    if (slotted) list.push({ name: "Rear cover, 1U with cable slots", qty: slotted, params: { part: "rear-cover", slot: true } });
    if (total > slotted) list.push({ name: "Rear cover, 1U", qty: total - slotted, params: { part: "rear-cover", slot: false } });
  }
  return list;
}
// Which filament each part prints in: the visible frame, the panels and plates, the white
// inserts, or anything (hidden inside the rack).
const FILAMENT = {
  frame: ["post", "cross-beam", "side-beam", "cap", "foot"],
  panel: ["device-front", "blank", "keystone-panel", "rear-cover", "side-panel", "top-plate", "base-plate", "switch-tray", "hp-front", "screw-kit"],
  insert: ["light-bar", "name-tag"],
};
function filament(p) { return Object.keys(FILAMENT).find((f) => FILAMENT[f].includes(p.params.part)) || "any"; }
const FILAMENT_LABEL = { frame: "Frame colour", panel: "Panel colour", insert: "Insert colour", any: "Any colour (hidden inside the rack)" };
function byFilament(list) { return ["frame", "panel", "insert", "any"].map((f) => [f, list.filter((p) => filament(p) === f)]).filter(([, l]) => l.length); }
function slug(t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }
function renderParts() {
  const tb = $("parts");
  tb.innerHTML = "";
  for (const [f, group] of byFilament(partsList())) {
    const sw = el("span", { className: "swatch" });
    if (f !== "any") sw.style.background = state.colors[f] || "#F2F0EA";
    const count = group.reduce((a, p) => a + p.qty, 0);
    tb.append(el("tr", { className: "group" }, el("th", { colSpan: 3, scope: "colgroup" }, sw, `${FILAMENT_LABEL[f]} · ${count} pieces`)));
    for (const p of group) {
      const b = el("button", { type: "button", className: "ghost" }, "STL");
      b.addEventListener("click", async () => {
        b.disabled = true; b.textContent = "Rendering…";
        const r = await scad(scadParams({ ...p.params, detail: true }));
        b.disabled = false; b.textContent = "STL";
        if (r.ok && r.stl) save(new Blob([r.stl], { type: "model/stl" }), `${slug(p.name)}.stl`);
        else showErrors(r.errors?.length ? r.errors : [`${p.name}: nothing to print with these options`]);
      });
      tb.append(el("tr", {}, el("td", {}, p.name), el("td", { className: "qty" }, `× ${p.qty}`), el("td", {}, b)));
    }
  }
}
$("zip").addEventListener("click", async () => {
  const btn = $("zip"), list = partsList(), zip = new JSZip(), failed = [];
  btn.disabled = true;
  for (const [i, p] of list.entries()) {
    btn.textContent = `Rendering ${i + 1}/${list.length}…`;
    const r = await scad(scadParams({ ...p.params, detail: true }));
    if (r.ok && r.stl) zip.file(`${filament(p)}/${String(i + 1).padStart(2, "0")}-${slug(p.name)}-x${p.qty}.stl`, r.stl);
    else failed.push(`${p.name}: ${(r.errors || ["no output"]).join("; ")}`);
  }
  if (failed.length) showErrors(failed);
  zip.file("config.json", JSON.stringify(state, null, 2));
  zip.file("README.txt", `Rack parts, one folder per filament (frame, panel, insert, any). Quantities are in the file names (-xN).\nHardware: ${$("bom").textContent}\nConfiguration: config.json\n`);
  save(await zip.generateAsync({ type: "blob" }), "rack-parts.zip");
  btn.disabled = false; btn.textContent = "Download all (zip)";
});
function save(blob, name) {
  const a = el("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---- share link -----------------------------------------------------------------------
function saveLink() {
  const c = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  history.replaceState(null, "", `?c=${encodeURIComponent(c)}`);
}
$("share").addEventListener("click", async () => {
  saveLink();
  try { await navigator.clipboard.writeText(location.href); $("share").textContent = "Link copied"; }
  catch { $("share").textContent = "Copy it from the address bar"; }
  setTimeout(() => ($("share").textContent = "Copy link"), 2500);
});

// ---- wiring ---------------------------------------------------------------------------
let timer;
function changed(rebuildControls = false) {
  if (rebuildControls) renderControls();
  renderLayout();
  renderParts();
  saveLink();
  clearTimeout(timer);
  timer = setTimeout(renderPreview, 500);
}
$("fast").addEventListener("change", () => renderPreview());
for (const [g, label] of GROUPS) {
  const box = el("input", { type: "checkbox", checked: true });
  box.addEventListener("change", () => {
    if (box.checked) shown.add(g); else shown.delete(g);
    if (meshes[g]) meshes[g].visible = box.checked;
    renderPreview();   // renders only a group that's shown but out of date
  });
  $("show").append(el("label", { className: "chip" }, box, " " + label));
}
$("rerender").addEventListener("click", () => renderPreview());

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k in e && !k.includes("-")) e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.filter((k) => k != null));
  return e;
}

renderControls();
changed();
