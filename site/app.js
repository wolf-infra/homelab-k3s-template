// Rack configurator: options -> OpenSCAD (in a worker) -> three.js preview + STL downloads.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ---- catalogue (sizes mirror device() in rack-lib.scad) ------------------------------
const DEVICES = {
  "hp-mini": "HP EliteDesk / ProDesk Mini", "lenovo-tiny": "Lenovo ThinkCentre Tiny",
  "dell-micro": "Dell OptiPlex Micro", nuc: "Intel / ASUS NUC", pi: "Raspberry Pi 4 / 5 (case)",
  sg108e: "TP-Link TL-SG108E switch", custom: "Custom size",
  keystone: "Keystone patch panel", blank: "Blank (vented)", empty: "Empty U",
};
const SHORT = { "hp-mini": "HP Mini", "lenovo-tiny": "Lenovo Tiny", "dell-micro": "Dell Micro", nuc: "NUC", pi: "Raspberry Pi",
  sg108e: "TL-SG108E", custom: "Custom", keystone: "Keystone panel", blank: "Blank", empty: "Empty" };
const DEV = { "hp-mini": [177.8, 175, 34], "lenovo-tiny": [179, 183, 34.5], "dell-micro": [182, 178, 36], nuc: [117, 112, 54], pi: [92, 63, 30], sg108e: [158, 101, 25] };
const REAR_EXHAUST = ["hp-mini", "lenovo-tiny", "dell-micro", "nuc"];
const PANELS = ["blank", "empty", "keystone"];
const U = 44.45;

const SCHEMA = [
  { group: "Setup", open: true },
  { key: "printer", label: "Printer", type: "select", def: "mega-pro", options: {
    "mega-pro": "Anycubic Mega Pro (210 mm)", ender3: "Creality Ender 3 (220 mm)",
    "prusa-mk4": "Prusa MK4 (250 × 210 mm)", bambu: "Bambu Lab A1 / P1S / X1 (256 mm)", custom: "Custom bed" } },
  { key: "custom_bed", label: "Bed x, y, z (mm)", type: "vec3", def: [210, 210, 205], names: ["x", "y", "z"], when: (s) => s.printer === "custom" },
  { key: "standard", label: "Rack width", type: "seg", def: "narrow", options: { narrow: "Narrow", "10inch": "EIA 10-inch", custom: "Custom" },
    help: (s) => s.standard === "narrow" ? "192 mm opening: HP, Lenovo and Dell mini PCs, NUCs, a Pi, an 8-port switch. Prints on any bed from 210 mm."
      : s.standard === "10inch" ? "222 mm opening, standard 10-inch rack holes: fits 10-inch rack gear. Needs a 256 mm bed."
      : "Any opening: the site warns if the faceplates no longer fit your bed." },
  { key: "custom_w", label: "Opening between the posts (mm)", type: "number", def: 192, min: 160, max: 260, step: 1, when: (s) => s.standard === "custom" },
  { key: "rack_u", label: "Height", type: "useg", def: 6, choices: [4, 6, 8, 10], min: 2, max: 16 },
  { key: "rack_d", label: "Depth (mm)", type: "number", def: 230, min: 160, max: 240, step: 5,
    help: "Front of the front posts to the back of the rear posts." },
  { group: "Look", open: true },
  { key: "preset", label: "Style", type: "seg", def: "classic", options: { classic: "Classic", monolith: "Monolith", studio: "Studio" } },
  { key: "colors", label: "Filament colours", type: "colors", def: { frame: "#F3F1EC", panel: "#232427", insert: "#F7F7F4" } },
  { key: "vents", label: "Vent style", type: "select", def: "grade", options: {
    grade: "Grade: openings shrink into dimples", radial: "Radial", fade: "Fade from a corner", band: "Band",
    full: "Full grill", solid: "Solid" } },
  { key: "pattern", label: "Vent shape", type: "select", def: "hex", options: {
    hex: "Hexagon", circle: "Circle", slot: "Slot", louvre: "Louvre", diamond: "Diamond", flute: "Fluted" } },
  { key: "top_style", label: "Top plate", type: "select", def: "grill-logo", options: {
    "grill-logo": "Grill with logo", logo: "Solid with logo", minimal: "Solid, small engraved logo", honeycomb: "Grill, no logo" } },
  { key: "logo_text", label: "Logo text", type: "text", def: "HOMELAB", when: (s) => s.top_style !== "honeycomb" },
  { key: "hex_d", label: "Cell size (mm)", type: "range", def: 9, min: 6, max: 14, step: 0.5, fine: true },
  { key: "grade_min", label: "Fade: smallest hexagon", type: "range", def: 0.6, min: 0.2, max: 1, step: 0.05, when: (s) => s.vents === "grade", fine: true,
    help: "1 = no fade; lower fades the open hexagons out more." },
  { key: "ring", label: "Closed dimples around the vents", type: "range", def: 0.2, min: 0, max: 0.3, step: 0.02, when: (s) => !["full", "solid"].includes(s.vents), fine: true,
    help: "Closed hexagons where the open ones end; 0 = none." },
  { key: "fade_cut", label: "Open area", type: "range", def: 0.62, min: 0.3, max: 0.9, step: 0.02, when: (s) => !["full", "solid"].includes(s.vents), fine: true },
  { key: "medallion", label: "Logo frame", type: "select", def: "pill", options: { pill: "Pill", rounded: "Rounded rectangle", circle: "Circle", none: "None" },
    when: (s) => !["honeycomb", "minimal"].includes(s.top_style), fine: true },
  { key: "front_logo", label: "Logo on the top front blank too", type: "toggle", def: false, fine: true },
  { key: "front_text", label: "Name on the top frame", type: "text", def: "", fine: true },
  { key: "u_numbers", label: "U numbers on the post", type: "toggle", def: true, fine: true },
  { group: "Faceplates" },
  { key: "window_style", label: "Device window", type: "seg", def: "open", options: { open: "Open", grill: "Grill" } },
  { key: "nameplates", label: "Name tags (white stencil inserts)", type: "toggle", def: true },
  { key: "led_strip", label: "Status light strip (light bars)", type: "toggle", def: true },
  { key: "window_align", label: "Window side", type: "seg", def: "right", options: { left: "Left", right: "Right" }, when: (s) => s.nameplates, fine: true },
  { key: "front_screws", label: "Screws per faceplate", type: "seg", def: "middle", options: { middle: "2", outer: "4" }, fine: true },
  { key: "custom_device", label: "Custom device w, d, h (mm)", type: "vec3", def: [150, 150, 40], names: ["width", "depth", "height"],
    when: (s) => s.rows.some((r) => r[0][0] === "custom") },
  { key: "fill_blanks", label: "Empty U get a blank plate", type: "toggle", def: true },
  { group: "Enclosure" },
  { key: "side", label: "Side panels", type: "seg", def: "magnet", options: { magnet: "Magnetic", none: "Open frame" } },
  { key: "side_vents", label: "Side vents", type: "seg", def: "all", options: { lower: "Lower", all: "All", none: "None" }, when: (s) => s.side !== "none" },
  { key: "rear", label: "Back of a new U", type: "seg", def: "cover", options: { cover: "Vented cover", open: "Open" } },
  { key: "fan", label: "Fan", type: "seg", def: "none", options: { none: "None", base: "140 mm in the base" } },
  { key: "feet_h", label: "Feet (mm)", type: "range", def: 0, min: 0, max: 30, step: 1, help: "10 mm for looks, 15–18 mm with a base fan. They press into the base corners." },
  { key: "feet_inset", label: "Feet set back (mm)", type: "range", def: 0, min: 0, max: 10, step: 1, help: "6 mm leaves a shadow gap: the rack floats.", when: (s) => s.feet_h > 0, fine: true },
  { key: "filters", label: "Dust filter frames", type: "toggle", def: false, fine: true },
];
// What each style sets (mirrors pick() in rack-lib.scad). Choosing a style resets these controls.
const PRESETS = {
  classic: { pattern: "hex", vents: "grade", ring: 0.2, grade_min: 0.6, top_style: "grill-logo", medallion: "pill", hex_d: 9, side_vents: "all", colors: { frame: "#F3F1EC", panel: "#232427", insert: "#F7F7F4" } },
  monolith: { pattern: "louvre", vents: "full", ring: 0, top_style: "minimal", medallion: "none", hex_d: 9, side_vents: "all", colors: { frame: "#5A5E65", panel: "#1E2023", insert: "#F7F7F4" } },
  studio: { pattern: "circle", vents: "full", ring: 0, top_style: "grill-logo", medallion: "rounded", hex_d: 7, side_vents: "all", colors: { frame: "#F3F1EC", panel: "#56626E", insert: "#F7F7F4" } },
};

// ---- rows: one per U (a taller device spans several), bottom to top ------------------------
// [front, middle, back], each [kind, ...args], as `slots` in rack-lib.scad:
//   front  [device, hostname] | ["keystone", ports] | ["blank"] | ["empty"]
//   middle ["rails"] | ["shelf", bay, cradle] | ["caddy", bricks, cradle] | ["tray"] | ["none"]
//   back   ["vent"] | ["slots"] | ["solid"] | ["switch"] | ["open"]
const innerW = () => state.standard === "10inch" ? 222.25 : state.standard === "custom" ? state.custom_w : 192;
const dims = (k) => k === "custom" ? state.custom_device : DEV[k];
const isDevice = (k) => !PANELS.includes(k);
const isWide = (k) => isDevice(k) && dims(k)[0] >= innerW() - 20;
const span = (r) => isDevice(r[0][0]) ? Math.max(1, Math.ceil((dims(r[0][0])[2] + 9) / U)) : 1;
const maxBricks = () => Math.floor((innerW() - 6.4) / 50.4);
const usedU = () => state.rows.reduce((a, r) => a + span(r), 0);
const rowAt = (i) => state.rows.slice(0, i).reduce((a, r) => a + span(r), 0);
const hasCradle = () => state.rows.some((r) => ["shelf", "caddy"].includes(r[1][0]) && r[1][2]);
const backDefault = (k) => state.rear === "open" ? ["open"] : ["sg108e", "keystone"].includes(k) ? ["slots"] : ["vent"];   // cords leave where the bricks are
// The engineer's defaults for a dropped item: the middle that carries it and a back that lets it breathe.
function defaultRow(k, keepBack) {
  const front = k === "keystone" ? ["keystone", 8] : isDevice(k) ? [k, ""] : [k];
  const middle = k === "keystone" ? ["caddy", Math.min(3, maxBricks()), !hasCradle()]
    : !isDevice(k) ? ["none"] : isWide(k) ? ["rails"] : ["shelf", k === "sg108e", false];
  if (k === "sg108e" && !hasCradle() && !state.rows.some((r) => r[0][0] === "keystone")) middle[2] = true;
  const back = keepBack && !(REAR_EXHAUST.includes(k) && keepBack[0] === "solid") && keepBack[0] !== "switch" ? keepBack : backDefault(k);
  return [front, middle, back];
}
// Pad with empty U up to the height, drop empty U from the top while it overflows.
function normalize() {
  while (usedU() < state.rack_u) state.rows.push([["empty"], ["none"], backDefault("empty")]);
  for (let i = state.rows.length - 1; i >= 0 && usedU() > state.rack_u; i--) if (state.rows[i][0][0] === "empty") state.rows.splice(i, 1);
}
// Older links carry `layout`: turn it into rows with the defaults.
function fromLayout(layout) {
  state.rows = [];
  for (const it of layout) {
    if (!Array.isArray(it) || !Object.hasOwn(DEVICES, it[0])) continue;
    const n = PANELS.includes(it[0]) && it[0] !== "keystone" ? Math.max(1, Math.min(4, Math.round(Number(it[1]) || 1))) : 1;
    for (let k = 0; k < n; k++) { const r = defaultRow(it[0]); if (isDevice(it[0])) r[0][1] = hostname(it[2]); state.rows.push(r); }
  }
}

// ---- state -----------------------------------------------------------------------
const state = { rows: [] };
for (const o of SCHEMA) if (o.key) state[o.key] = structuredClone(o.def);
let logoSvg = null;
const hostname = (t) => String(t ?? "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 10);
fromLayout([["hp-mini"], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["sg108e"], ["keystone"]]);   // the reference build

// A shared link is untrusted input: take only known keys, each checked against its type.
const ZONES = [["keystone", "blank", "empty", ...Object.keys(DEV), "custom"], ["rails", "shelf", "caddy", "tray", "none"], ["vent", "slots", "solid", "switch", "open"]];
function loadLink(raw) {
  if (typeof raw !== "object" || raw === null) return;
  for (const s of SCHEMA) {
    if (!s.key || !Object.hasOwn(raw, s.key)) continue;
    const v = raw[s.key];
    if (s.type === "select" || s.type === "seg") { if (Object.hasOwn(s.options, v)) state[s.key] = v; }
    else if (s.type === "toggle") state[s.key] = v === true;
    else if (s.type === "text") state[s.key] = String(v).slice(0, 40);
    else if (s.type === "vec3") { if (Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(+n))) state[s.key] = v.map(Number); }
    else if (s.type === "colors") { for (const k of ["frame", "panel", "insert"]) if (/^#[0-9a-f]{6}$/i.test(v?.[k])) state.colors[k] = v[k]; }
    else { const n = Number(v); if (Number.isFinite(n)) state[s.key] = Math.min(s.max ?? n, Math.max(s.min ?? n, n)); }
  }
  if (Array.isArray(raw.rows)) {
    state.rows = raw.rows.filter((r) => Array.isArray(r) && r.length === 3 && [0, 1, 2].every((z) => Array.isArray(r[z]) && ZONES[z].includes(r[z][0]))).slice(0, 24)
      .map(([f, m, b]) => [
        f[0] === "keystone" ? ["keystone", [4, 6, 8].includes(Number(f[1])) ? Number(f[1]) : 8] : isDevice(f[0]) ? [f[0], hostname(f[1])] : [f[0]],
        m[0] === "caddy" ? ["caddy", Math.max(0, Math.min(4, Math.round(Number(m[1]) || 0))), m[2] === true] : m[0] === "shelf" ? ["shelf", m[1] === true, m[2] === true] : [m[0]],
        [b[0]]]);
  } else if (Array.isArray(raw.layout)) fromLayout(raw.layout);
}
try {
  const c = new URLSearchParams(location.search).get("c");
  if (c) loadLink(JSON.parse(decodeURIComponent(escape(atob(c)))));
} catch { /* a broken link: keep the defaults */ }
normalize();

function scadParams(extra = {}) {
  const p = {};
  for (const o of SCHEMA) if (o.key && o.key !== "colors") p[o.key] = state[o.key];
  p.slots = state.rows.map(([f, m, b], i) => [f[0] === "empty" ? [state.fill_blanks ? "blank" : "none"] : isDevice(f[0]) ? [f[0], tagName(i)] : f, m, b]);
  p.fill_blanks = false;   // the empty U are in the rows already
  p.show_sides = true;
  return { ...p, ...extra };
}

// ---- issues: what won't print, what will run hot --------------------------------------
function segs() {
  const n = Math.ceil(state.rack_u / 4);
  return Array.from({ length: n }, (_, i) => Math.floor(state.rack_u / n) + (i < state.rack_u % n ? 1 : 0));
}
// frame rails: a pair either side of every post splice (kit_at in rack-lib.scad), unless a middle
// there already ties the U; inside a taller device they become ties
function frameRails() {
  const s = segs(), starts = s.map((_, i) => s.slice(0, i).reduce((a, b) => a + b, 0));
  const mid = Math.floor(state.rack_u / 2);
  const at = s.length > 1 ? starts.slice(1).flatMap((j) => [j - 1, j]) : [mid - 1, mid];
  const midU = [], inside = [];
  state.rows.forEach((r, i) => { const k = rowAt(i); if (r[1][0] !== "none") midU.push(k); for (let j = 1; j < span(r); j++) inside.push(k + j); });
  return { kit: at.filter((k) => k >= 0 && k < state.rack_u && !midU.includes(k) && !inside.includes(k)),
    tie: at.filter((k) => k >= 0 && k < state.rack_u && inside.includes(k)) };
}
function validate() {
  const out = [];
  const add = (level, i, zone, msg, fix) => out.push({ level, i, zone, msg, fix });
  if (usedU() > state.rack_u) add("error", null, null, `The layout needs ${usedU()} U but the rack has ${state.rack_u} U: remove a device or raise the height.`);
  const room = state.rack_d - 37;   // faceplate to the rail stops at the back, about
  state.rows.forEach((r, i) => {
    const [f, m, b] = r, k = f[0], name = SHORT[k];
    if (isDevice(k)) {
      const d = dims(k);
      if (d[1] > room) add("error", i, 0, `${name} is ${d[1]} mm deep: this rack fits about ${room} mm. Raise the depth.`);
      if (d[0] + 2 >= innerW()) add("error", i, 0, `${name} (${d[0]} mm) is too wide for the ${innerW()} mm opening.`);
      if (isWide(k) && m[0] !== "rails") add("error", i, 1, `${name} is wide: it sits on rails.`, () => { r[1] = ["rails"]; });
      if (!isWide(k) && m[0] !== "shelf") add("error", i, 1, `${name} is narrow: it sits on a shelf.`, () => { r[1] = ["shelf", false, false]; });
      if (REAR_EXHAUST.includes(k) && b[0] === "solid") add("error", i, 2, `${name} blows air out the back: a solid cover traps it.`, () => { r[2] = ["vent"]; });
      if (REAR_EXHAUST.includes(k) && b[0] === "slots") add("warn", i, 2, `A cable-slot cover has about 60 % of the vent area behind ${name}.`, () => { r[2] = ["vent"]; });
      if (b[0] === "switch") add("error", i, 2, `The switch tray at the back runs into ${name}.`, () => { r[2] = backDefault(k); });
    } else {
      if (["rails", "shelf"].includes(m[0])) add("error", i, 1, `${m[0] === "rails" ? "Rails" : "A shelf"} without a device in front.`, () => { r[1] = ["none"]; });
      if (b[0] === "switch" && m[0] !== "none") add("error", i, 2, "The switch tray at the back needs the middle of this U free.", () => { r[1] = ["none"]; });
    }
    if (m[0] === "caddy" && m[1] > maxBricks()) add("error", i, 1, `${m[1]} bricks don't fit this width: ${maxBricks()} at most.`, () => { m[1] = maxBricks(); });
  });
  if (state.led_strip) {
    const cradles = state.rows.filter((r) => ["shelf", "caddy"].includes(r[1][0]) && r[1][2]).length;
    const caddy = state.rows.findIndex((r) => r[1][0] === "caddy"), host = caddy >= 0 ? caddy : state.rows.findIndex((r) => r[1][0] === "shelf");
    if (!cradles) add("error", host >= 0 ? host : null, host >= 0 ? 1 : null,
      host >= 0 ? "The status strip has no controller: put its cradle here." : "The status strip has no controller: add a brick caddy or a shelf for its cradle, or turn the strip off.",
      host >= 0 ? () => { state.rows[host][1][2] = true; } : undefined);
    if (cradles > 1) add("warn", null, null, `${cradles} controller cradles: one is enough.`);
  }
  const pcs = state.rows.filter((r) => ["hp-mini", "lenovo-tiny", "dell-micro"].includes(r[0][0])).length;
  const places = state.rows.reduce((a, r) => a + (r[1][0] === "caddy" ? r[1][1] : r[1][0] === "shelf" && r[1][1] ? 1 : 0), 0);
  if (pcs > places) add("warn", null, null, `${pcs} mini PCs, ${places} brick place${places === 1 ? "" : "s"}: ${pcs - places} power brick${pcs - places > 1 ? "s stay" : " stays"} outside the rack.`);
  return out;
}

// ---- undo / redo ---------------------------------------------------------------------------
const past = [], future = [];
let lastSnap = null;
function snapshot() {
  const s = JSON.stringify(state);
  if (lastSnap && s !== lastSnap) { past.push(lastSnap); if (past.length > 100) past.shift(); future.length = 0; }
  lastSnap = s;
  $("undo").disabled = !past.length; $("redo").disabled = !future.length;
}
function restore(s) { Object.assign(state, JSON.parse(s)); lastSnap = s; changed(true, false, true); $("undo").disabled = !past.length; $("redo").disabled = !future.length; }
function undo() { if (past.length) { future.push(lastSnap); restore(past.pop()); } }
function redo() { if (future.length) { past.push(lastSnap); restore(future.pop()); } }
let toastTimer;
function toast(msg, canUndo = true) {
  const t = $("toast");
  t.replaceChildren(el("span", {}, msg));
  if (canUndo) { const b = el("button", { type: "button", className: "btn sm" }, "Undo"); b.addEventListener("click", () => { undo(); t.hidden = true; }); t.append(b); }
  t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 5000);
}

// ---- controls (right panel, nothing selected) ---------------------------------------------
const $ = (id) => document.getElementById(id);
const openGroups = new Set(SCHEMA.filter((o) => o.group && o.open).map((o) => o.group));
const openFine = new Set();
function keepFocus(fn) {
  const id = document.activeElement?.id;
  fn();
  if (id) document.getElementById(id)?.focus({ preventScroll: true });
}
function summary(group) {
  const s = state;
  return group === "Setup" ? `${{ "mega-pro": "Mega Pro", ender3: "Ender 3", "prusa-mk4": "MK4", bambu: "Bambu", custom: "Custom bed" }[s.printer]} · ${s.rack_u}U · ${s.rack_d} mm`
    : group === "Look" ? `${s.preset[0].toUpperCase()}${s.preset.slice(1)}`
    : group === "Faceplates" ? [s.window_style === "open" ? "Open window" : "Grill", s.nameplates && "tags", s.led_strip && "light bars"].filter(Boolean).join(" · ")
    : [s.side === "magnet" ? "Magnetic sides" : "Open frame", s.fan === "base" ? "fan" : "no fan", s.feet_h ? `${s.feet_h} mm feet` : "no feet"].join(" · ");
}
function renderControls() {
  keepFocus(() => {
    const root = $("controls");
    root.innerHTML = "";
    let body = null, fine = null;
    const flush = () => { if (fine && fine.querySelector(".fields").children.length) body.append(fine); };
    for (const o of SCHEMA) {
      if (o.group) {
        flush();
        const g = o.group;
        const d = el("details", { className: "sect", open: openGroups.has(g) }, el("summary", {}, el("h2", {}, g), el("span", { className: "meta" }, summary(g))));
        d.addEventListener("toggle", () => { if (d.open) openGroups.add(g); else openGroups.delete(g); });
        body = el("div", { className: "fields" });
        fine = el("details", { className: "fine", open: openFine.has(g) }, el("summary", {}, "Fine-tune…"), el("div", { className: "fields" }));
        fine.addEventListener("toggle", () => { if (fine.open) openFine.add(g); else openFine.delete(g); });
        d.append(body); root.append(d);
        continue;
      }
      if (o.when && !o.when(state)) continue;
      (o.fine ? fine.querySelector(".fields") : body).append(control(o));
    }
    flush();
  });
}
function control(o) {
  const id = `opt-${o.key}`;
  const v = state[o.key];
  const set = (val, rebuild = true) => { state[o.key] = val; changed(rebuild); };
  if (o.type === "toggle") {
    const i = el("input", { type: "checkbox", id, checked: v });
    i.addEventListener("change", () => set(i.checked));
    return el("label", { className: "toggle", htmlFor: id }, i, o.label);
  }
  if (o.type === "colors") {
    const pick = (k, label) => {
      const i = el("input", { type: "color", id: `${id}-${k}`, value: v[k] || "#F7F7F4" });
      i.addEventListener("input", () => { state.colors[k] = i.value; recolor(); renderParts(); saveLink(); });
      return el("label", {}, i, label);
    };
    return el("div", { className: "field" }, el("span", {}, o.label),
      el("div", { className: "colors" }, pick("frame", "Frame"), pick("panel", "Panels"), pick("insert", "Inserts")));
  }
  if (o.type === "vec3") {
    return el("div", { className: "field", role: "group", "aria-label": o.label }, el("span", {}, o.label), el("div", { className: "trio" }, ...v.map((n, i) => {
      const x = el("input", { type: "number", id: `${id}-${i}`, value: n, min: 10, max: 400, step: 1, "aria-label": `${o.label}: ${o.names[i]}` });
      x.addEventListener("change", () => { state[o.key][i] = Number(x.value); changed(true); });
      return x;
    })));
  }
  const label = el("span", {}, o.label + (o.type === "range" ? `: ${v}` : ""));
  let input, wrap = "label";
  if (o.type === "seg" || o.type === "useg") {
    wrap = "div";
    const opts = o.type === "seg" ? Object.entries(o.options) : o.choices.map((n) => [n, `${n}U`]);
    input = seg(o.label, opts, v, id, (k) => {
      if (o.key === "preset") { const p = structuredClone(PRESETS[k]); Object.assign(state, p, { colors: { ...state.colors, ...p.colors } }); recolor(); }
      set(o.type === "useg" ? Number(k) : k);
    });
    if (o.type === "useg") {
      const n = el("input", { type: "number", id, min: o.min, max: o.max, step: 1, value: v, "aria-label": `${o.label} in U` });
      n.style.width = "68px";
      n.addEventListener("change", () => set(Math.min(o.max, Math.max(o.min, Math.round(Number(n.value) || o.def)))));
      input = el("div", { className: "inline" }, input, n);
    }
  } else if (o.type === "select") {
    input = el("select", { id }, ...Object.entries(o.options).map(([k, t]) => el("option", { value: k, selected: k === v }, t)));
    input.addEventListener("change", () => set(input.value));
  } else if (o.type === "range") {
    input = el("input", { id, type: "range", min: o.min, max: o.max, step: o.step, value: v });
    input.addEventListener("input", () => { label.textContent = `${o.label}: ${input.value}`; });
    input.addEventListener("change", () => set(Number(input.value)));
  } else {
    input = el("input", { id, type: o.type, min: o.min, max: o.max, step: o.step, value: v });
    input.addEventListener("change", () => set(o.type === "text" ? input.value.slice(0, 40) : Number(input.value), o.type !== "text"));
  }
  const f = el(wrap, { className: "field", htmlFor: wrap === "label" ? id : undefined }, label, input);
  if (o.help) f.append(el("small", {}, typeof o.help === "function" ? o.help(state) : o.help));
  return f;
}
function seg(label, opts, v, id, onPick) {
  return el("div", { className: `seg${opts.length <= 3 ? " grow" : ""}`, role: "group", "aria-label": label },
    ...opts.map(([k, t], i) => {
      const b = el("button", { type: "button", id: `${id}-${i}`, "aria-pressed": String(String(k) === String(v)) }, t);
      b.addEventListener("click", () => onPick(k));
      return b;
    }));
}

// ---- the grid: one row per U, front / middle / back -----------------------------------------
let selected = null;   // row index, kept out of the saved state
let zonesOpen = false;  // the stack shows devices only; edit mode shows front, middle and back
$("edit-zones").addEventListener("click", () => {
  zonesOpen = !zonesOpen;
  $("edit-zones").setAttribute("aria-pressed", String(zonesOpen));
  $("edit-zones").textContent = zonesOpen ? "Done" : "Edit front · middle · back";
  $("cols").hidden = !zonesOpen;
  document.documentElement.style.setProperty("--pw-l", zonesOpen ? "420px" : "320px");   // room for three columns
  resize();
  $("grid-hint").textContent = zonesOpen ? "Drag a front to move the whole U, or a middle or back to swap just that part." : "Drag a device to move it, click it to edit it. Keys: ↑ ↓ to step, Alt + ↑ ↓ to move, Delete to clear.";
  renderGrid();
});
const ZONE_NAMES = ["front", "middle", "back"];
function hasTag(k) { return state.nameplates && isDevice(k) && !["sg108e", "pi", "nuc"].includes(k) && span([[k]]) === 1; }
function tagName(i) {
  const r = state.rows[i];
  if (!r || !hasTag(r[0][0])) return "";
  if (r[0][1]) return r[0][1];
  const n = state.rows.slice(0, i + 1).filter((x) => hasTag(x[0][0])).length;
  return `node-${String(n).padStart(2, "0")}`;
}
function cellText(r, z, i) {
  const [f, m, b] = r;
  if (z === 0) {
    if (f[0] === "keystone") return [SHORT.keystone, `${f[1]} ports${f[1] === 8 ? " (4 + 4)" : ""}`];
    if (f[0] === "empty") return ["Empty U", "drop a device here"];
    if (f[0] === "blank") return ["Blank", "vented plate"];
    return [SHORT[f[0]], tagName(i) || `${dims(f[0])[1]} mm deep`];
  }
  if (z === 1) {
    if (m[0] === "rails") return ["Rails", "under the device"];
    if (m[0] === "shelf") return ["Shelf", [m[1] && "brick bay", m[2] && "controller"].filter(Boolean).join(" + ") || "plain"];
    if (m[0] === "caddy") return ["Brick caddy", `${m[1]} brick${m[1] === 1 ? "" : "s"}${m[2] ? " + controller" : ""}`];
    if (m[0] === "tray") return ["Cable tray", "vented"];
    return ["Nothing", ""];
  }
  return { vent: ["Vented", "cover"], slots: ["Cable slots", "cover"], solid: ["Solid", "cover"], switch: ["Switch tray", "ports out the back"], open: ["Open", "no cover"] }[b[0]];
}
let issues = [];
function renderGrid() {
  keepFocus(() => {
    const grid = $("grid");
    grid.innerHTML = "";
    const { kit, tie } = frameRails();
    const rows = [];
    state.rows.forEach((r, i) => {
      const k = rowAt(i), n = span(r);
      const flag = issues.filter((x) => x.i === i);
      const lvl = flag.some((x) => x.level === "error") ? "error" : flag.length ? "warn" : "";
      const ulabel = n > 1 ? `U${k + n}–${k + 1}` : `U${k + 1}`;
      const handle = el("button", { type: "button", className: `u${lvl ? " " + lvl : ""}${selected === i ? " sel" : ""}`, id: `u-${i}`, draggable: true,
        "aria-label": `${ulabel}: select, or drag to move the whole U`, title: "Click to edit, drag to move the whole U" }, ulabel);
      handle.addEventListener("click", () => select(i));
      dragSource(handle, { kind: "row", i });
      dropTarget(handle, i, 0);
      const cells = (zonesOpen ? [0, 1, 2] : [0]).map((z) => {
        const [t, sub] = cellText(r, z, i);
        const zIssues = zonesOpen ? flag.filter((x) => x.zone === z) : flag;
        const locked = z === 1 && r[1][0] === "none" && (kit.includes(k) || tie.some((u) => u > k && u < k + n));
        const lv = zIssues.some((x) => x.level === "error") ? " error" : zIssues.length ? " warn" : "";
        const dim = r[z][0] === "empty" || (z > 0 && ["none", "open"].includes(r[z][0]) && !locked);
        const c = el("button", { type: "button", className: `cell z${z}${lv}${locked ? " locked" : ""}${dim ? " dim" : ""}${selected === i ? " sel" : ""}`,
          id: `cell-${i}-${z}`, draggable: !(z === 0 && r[0][0] === "empty") && !(z === 1 && r[1][0] === "none"), "aria-label": `${ulabel} ${ZONE_NAMES[z]}: ${t} ${sub}` },
          el("strong", {}, locked ? "Frame rails" : t), el("span", {}, locked ? "locked: they tie the post joint" : zIssues[0] ? zIssues[0].msg.split(":")[0] : sub));
        c.addEventListener("click", () => select(i));
        dragSource(c, z === 0 ? { kind: "row", i } : { kind: "zone", i, z });
        dropTarget(c, i, z);
        return c;
      });
      const row = el("li", { className: `row${zonesOpen ? "" : " stack"}` }, handle, ...cells);
      row.style.setProperty("--span", n);
      rows.push(row);
    });
    grid.append(...rows.reverse());
    grid.classList.toggle("stack", !zonesOpen);
    $("layout-u").textContent = `${usedU()} / ${state.rack_u} U`;
    $("layout-u").style.color = usedU() > state.rack_u ? "var(--error)" : "";
  });
}
function select(i) {
  selected = i === selected ? null : i;
  renderGrid(); renderInspector(); highlight();
}

// Drag and drop: a front (or the U label) moves the whole U, back included; a middle or back swaps with the same
// zone of another U; a catalogue card fills a U with that device and its defaults.
let dragging = null;
function dragSource(node, data) {
  node.addEventListener("dragstart", (e) => {
    if (!node.draggable) return;
    dragging = data; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", JSON.stringify(data));
    document.body.classList.add("dragging", `drag-z${data.kind === "zone" ? data.z : 0}`);
  });
  node.addEventListener("dragend", () => { dragging = null; document.body.classList.remove("dragging", "drag-z0", "drag-z1", "drag-z2"); document.querySelectorAll(".over").forEach((x) => x.classList.remove("over")); });
}
function canDrop(d, i, z) {
  if (!d) return false;
  if (d.kind === "device") return z === 0;
  if (d.kind === "row") return z === 0 && d.i !== i;
  return d.kind === "zone" && d.z === z && d.i !== i;
}
function dropTarget(node, i, z) {
  node.addEventListener("dragover", (e) => { if (canDrop(dragging, i, z)) { e.preventDefault(); node.classList.add("over"); } });
  node.addEventListener("dragleave", () => node.classList.remove("over"));
  node.addEventListener("drop", (e) => { e.preventDefault(); node.classList.remove("over"); if (canDrop(dragging, i, z)) drop(dragging, i, z); });
}
function drop(d, i, z) {
  const rows = state.rows, at = `U${rowAt(i) + 1}`;
  if (d.kind === "device") { rows[i] = defaultRow(d.k, rows[i][2]); toast(`Added ${SHORT[d.k]} at ${at}`); }
  else if (d.kind === "row") {
    const from = `U${rowAt(d.i) + 1}`, moving = rows[d.i];
    [rows[d.i], rows[i]] = [rows[i], rows[d.i]];   // the whole U: front, middle and back
    toast(`Moved ${SHORT[moving[0][0]] || "the U"} from ${from} to ${at}`);
  } else { [rows[d.i][z], rows[i][z]] = [rows[i][z], rows[d.i][z]]; toast(`Moved the ${ZONE_NAMES[z]} part to ${at}`); }
  selected = i;
  changed(true);
}
// Keyboard: ↑/↓ steps through U, Alt+↑/↓ moves the selected U, Delete empties it, Esc deselects, ⌘Z undoes.
addEventListener("keydown", (e) => {
  if (e.target.matches?.("input, select, textarea")) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (selected === null || !e.target.closest?.("#grid")) { if (e.key === "Escape" && selected !== null) select(selected); return; }
  const step = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
  const j = selected + step;
  if (step && j >= 0 && j < state.rows.length) {
    e.preventDefault();
    if (e.altKey) drop({ kind: "row", i: selected }, j, 0); else select(j);
    $(`u-${j}`)?.focus();
  } else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); clearRow(selected); }
  else if (e.key === "Escape") select(selected);
});
function clearRow(i) { const k = SHORT[state.rows[i][0][0]]; state.rows[i] = [["empty"], ["none"], backDefault("empty")]; toast(`Cleared ${k}`); changed(true); }

// ---- inspector: the selected U's front, middle and back --------------------------------------
function renderInspector() {
  const ins = $("inspector"), rack = $("rack-view");
  if (selected === null || !state.rows[selected]) { ins.hidden = true; rack.hidden = false; selected = null; return; }
  ins.hidden = false; rack.hidden = true;
  keepFocus(() => {
    const i = selected, r = state.rows[i], [f, m, b] = r, k = rowAt(i), n = span(r);
    const head = el("header", { className: "rack-head" },
      el("div", { className: "ins-nav" }, el("button", { type: "button", className: "link", id: "ins-back" }, "‹ Rack"),
        el("span", {}, el("button", { type: "button", className: "btn sm", id: "ins-up", "aria-label": "The U above" }, "↑"), " ", el("button", { type: "button", className: "btn sm", id: "ins-down", "aria-label": "The U below" }, "↓"))),
      el("h2", {}, `${n > 1 ? `U${k + 1}–${k + n}` : `U${k + 1}`} · ${f[0] === "empty" ? "empty" : tagName(i) || SHORT[f[0]]}`),
      el("p", { className: "meta" }, isDevice(f[0]) ? `${DEVICES[f[0]]} · ${n}U · ${dims(f[0])[1]} mm deep` : DEVICES[f[0]]));
    const parts = [head];
    const mine = issues.filter((x) => x.i === i);
    if (mine.length) parts.push(issueList(mine));
    const front = el("div", { className: "fields" });
    const sel = el("select", { id: "ins-front" }, ...Object.entries(DEVICES).map(([key, t]) => el("option", { value: key, selected: key === f[0] }, t)));
    sel.addEventListener("change", () => { state.rows[i] = sel.value === "empty" ? [["empty"], ["none"], b] : defaultRow(sel.value, b); changed(true); });
    front.append(el("label", { className: "field", htmlFor: "ins-front" }, el("span", {}, "Faceplate"), sel));
    if (hasTag(f[0])) {
      const h = el("input", { type: "text", id: "ins-host", maxLength: 10, value: f[1] || "", placeholder: tagName(i), pattern: "[A-Za-z0-9._\\-]*", className: "hostname" });
      h.addEventListener("change", () => { f[1] = h.value = hostname(h.value); changed(true); });
      front.append(el("label", { className: "field", htmlFor: "ins-host" }, el("span", {}, "Hostname on the name tag"), h));
    }
    if (f[0] === "keystone") front.append(el("div", { className: "field" }, el("span", {}, "Ports"), seg("Ports", [[4, "4"], [6, "6"], [8, "8 (4 + 4)"]], f[1], "ins-ports", (v) => { f[1] = Number(v); changed(true); })));
    parts.push(section("Front", "faceplate", front));
    const mid = el("div", { className: "fields" });
    const options = isDevice(f[0]) ? (isWide(f[0]) ? [["rails", "Rails"]] : [["shelf", "Shelf"]]) : [["none", "Nothing"], ["caddy", "Brick caddy"], ["tray", "Cable tray"]];
    mid.append(seg("Middle", options, m[0], "ins-mid", (v) => { r[1] = v === "caddy" ? ["caddy", Math.min(3, maxBricks()), !hasCradle()] : v === "shelf" ? ["shelf", false, false] : [v]; changed(true); }));
    if (m[0] === "caddy") mid.append(el("div", { className: "field" }, el("span", {}, "Power bricks"), seg("Power bricks", Array.from({ length: maxBricks() + 1 }, (_, j) => [j, String(j)]), m[1], "ins-bricks", (v) => { m[1] = Number(v); changed(true); })));
    if (m[0] === "shelf") mid.append(toggle("ins-bay", "Power brick bay behind the device", m[1], (v) => { m[1] = v; }));
    if (["shelf", "caddy"].includes(m[0])) mid.append(toggle("ins-cradle", "Status light controller cradle", m[2], (v) => { m[2] = v; }));
    mid.append(el("small", { className: "meta" }, isDevice(f[0]) ? (isWide(f[0]) ? `The ${SHORT[f[0]]} sits on the rails.` : "The shelf can carry a power brick behind the device and the controller.") : "Behind a panel: power bricks and the controller, or cables."));
    parts.push(section("Middle", "on the rail pair", mid));
    const back = el("div", { className: "fields" });
    back.append(seg("Back", [["vent", "Vented"], ["slots", "Slots"], ["solid", "Solid"], ["switch", "Switch"], ["open", "Open"]], b[0], "ins-backz", (v) => { r[2] = [v]; changed(true); }));
    back.append(el("small", { className: "meta" }, { vent: "A 1U vented cover.", slots: "A cover with cable slots: where cords leave the rack.", solid: "A plain cover, no vents.", switch: "The TL-SG108E on a tray, ports out the back.", open: "No cover in this U." }[b[0]]));
    parts.push(section("Back", "on the rear posts", back));
    const dup = el("button", { type: "button", className: "btn", id: "ins-dup" }, "Duplicate U");
    dup.addEventListener("click", () => { const c = structuredClone(r); if (isDevice(c[0][0])) c[0][1] = ""; state.rows.splice(i + 1, 0, c); toast(`Duplicated ${SHORT[f[0]]}`); changed(true); });
    const clr = el("button", { type: "button", className: "btn danger", id: "ins-clear" }, "Clear U");
    clr.addEventListener("click", () => clearRow(i));
    parts.push(el("div", { className: "ins-actions" }, dup, clr));
    ins.replaceChildren(...parts);
    $("ins-back").addEventListener("click", () => select(i));
    $("ins-up").addEventListener("click", () => { if (i + 1 < state.rows.length) select(i + 1); });
    $("ins-down").addEventListener("click", () => { if (i > 0) select(i - 1); });
  });
}
function section(title, meta, body) { return el("section", { className: "ins-sect" }, el("div", { className: "sect-head" }, el("h3", {}, title), el("span", { className: "meta" }, meta)), body); }
function toggle(id, label, v, fn) {
  const i = el("input", { type: "checkbox", id, checked: !!v });
  i.addEventListener("change", () => { fn(i.checked); changed(true); });
  return el("label", { className: "toggle", htmlFor: id }, i, label);
}
function issueList(list) {
  return el("div", { className: "issues" }, ...list.map((x) => {
    const where = x.i === null ? "Rack" : `U${rowAt(x.i) + 1}${x.zone !== null && x.zone !== undefined ? " · " + ZONE_NAMES[x.zone] : ""}`;
    const card = el("div", { className: `issue ${x.level}` }, el("span", { className: "where" }, where), el("p", {}, x.msg));
    if (x.fix) { const b = el("button", { type: "button", className: "btn sm" }, "Fix"); b.addEventListener("click", () => { x.fix(); toast("Fixed"); changed(true); }); card.append(b); }
    else if (x.i !== null && x.i !== selected) { const b = el("button", { type: "button", className: "btn sm" }, "Show"); b.addEventListener("click", () => select(x.i)); card.append(b); }
    return card;
  }));
}

// ---- the catalogue: a drawer beside the grid, cards to click or drag onto a U ---------------
const CATEGORIES = [
  ["mini", "Mini PCs", ["hp-mini", "lenovo-tiny", "dell-micro", "nuc"]],
  ["sbc", "Single-board computers", ["pi"]],
  ["network", "Switches", ["sg108e"]],
  ["patch", "Patch panels", ["keystone"]],
  ["panels", "Blanks and gaps", ["blank", "empty"]],
  ["custom", "Custom", ["custom"]],
];
const NOTE = { "hp-mini": "EliteDesk / ProDesk G3 to G9 Mini. Open bezel, light bar, name tag.", "lenovo-tiny": "ThinkCentre M7x0q / M9x0q. Open bezel, light bar, name tag.",
  "dell-micro": "OptiPlex Micro. Open bezel, light bar, name tag.", nuc: "Intel / ASUS NUC on a drop-in shelf.", pi: "Raspberry Pi 4 / 5 in its case, on a shelf.",
  custom: "Any box: set its width, depth and height under Faceplates.", sg108e: "TP-Link TL-SG108E on a shelf, a power brick behind it.",
  keystone: "Keystone jacks (4, 6 or 8), a brick caddy and the controller behind.", blank: "A vented filler plate.", empty: "Leave the U free." };
let pickerCat = "all";
function deviceIcon(k) {   // a small front view: the plate, its window or jacks, its height in U
  const n = span([[k]]), h = 12 * n + 4;
  const inner = k === "keystone" ? [0, 1, 2, 3, 5, 6, 7, 8].map((i) => `<rect x="${9 + i * 5.2}" y="5" width="4" height="6" rx="0.6"/>`).join("")
    : k === "blank" ? Array.from({ length: 9 }, (_, i) => `<circle cx="${12 + i * 5}" cy="${h / 2}" r="1.3"/>`).join("")
    : k === "empty" ? "" : `<rect x="8" y="4" width="${k === "pi" ? 22 : k === "sg108e" ? 34 : 44}" height="${h - 8}" rx="1.5"/>`;
  return `<svg viewBox="0 0 60 ${h}" width="60" height="${h}" aria-hidden="true"><rect x="1" y="1" width="58" height="${h - 2}" rx="3" class="plate${k === "empty" ? " ghost" : ""}"/><g class="cut">${inner}</g></svg>`;
}
function addDevice(k) {
  const at = selected !== null && state.rows[selected]?.[0][0] === "empty" ? selected : state.rows.findIndex((r) => r[0][0] === "empty");
  if (at >= 0) { state.rows[at] = defaultRow(k, state.rows[at][2]); selected = at; }
  else { state.rows.push(defaultRow(k)); selected = state.rows.length - 1; }
  toast(`Added ${SHORT[k]} at U${rowAt(selected) + 1}`);
  changed(true);
}
function renderPicker() {
  const q = $("picker-q").value.trim().toLowerCase();
  $("picker-cats").replaceChildren(...[["all", "All", CATEGORIES.flatMap((c) => c[2])], ...CATEGORIES].map(([id, title, keys]) => {
    const b = el("button", { type: "button", "aria-pressed": String(id === pickerCat) }, title, el("span", { className: "meta" }, String(keys.length)));
    b.addEventListener("click", () => { pickerCat = id; renderPicker(); });
    return b;
  }));
  const grid = $("picker-grid");
  grid.innerHTML = "";
  for (const [, title, keys] of CATEGORIES.filter(([c]) => pickerCat === "all" || c === pickerCat)) {
    const match = keys.filter((k) => !q || `${DEVICES[k]} ${NOTE[k]} ${title}`.toLowerCase().includes(q));
    if (!match.length) continue;
    grid.append(el("h3", {}, title), el("div", { className: "cards" }, ...match.map((k) => {
      const icon = el("span", { className: "icon" }); icon.innerHTML = deviceIcon(k);
      const b = el("button", { type: "button", className: "card", id: `add-${k}`, draggable: true, title: "Click to add, or drag onto a U" }, icon,
        el("span", { className: "txt" }, el("strong", {}, DEVICES[k]), el("span", {}, NOTE[k])), el("span", { className: "u-tag" }, `${span([[k]])}U`));
      b.addEventListener("click", () => addDevice(k));
      dragSource(b, { kind: "device", k });
      return b;
    })));
  }
  if (!grid.children.length) grid.append(el("p", { className: "meta" }, `No device matches “${q}”. Try “Custom” for any box.`));
}
$("add-open").addEventListener("click", () => { const p = $("picker"); if (p.open) { p.close(); return; } $("picker-q").value = ""; renderPicker(); p.show(); $("picker-q").focus(); });
$("picker-x").addEventListener("click", () => $("picker").close());
$("picker").addEventListener("keydown", (e) => { if (e.key === "Escape") $("picker").close(); });
$("picker-q").addEventListener("input", renderPicker);
$("add-u").addEventListener("click", () => { state.rack_u = Math.min(16, state.rack_u + 1); toast(`The rack is ${state.rack_u}U`); changed(true); });

$("logo-file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 200 * 1024) { showErrors([`${f.name} is ${Math.round(f.size / 1024)} KB: the logo SVG must be under 200 KB.`]); e.target.value = ""; return; }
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

// ---- 3D viewer: the rack on the page's own stage, with a soft ground shadow --------------
const canvas = $("viewer");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.9;
const camera = new THREE.PerspectiveCamera(30, 1, 1, 6000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 8;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -450, right: 450, top: 450, bottom: -450, near: 1, far: 4000 });
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.ShadowMaterial({ opacity: 0.14 }));
ground.receiveShadow = true;
scene.add(ground);
// the selected U: a translucent band across the rack
const pick = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x2f6beb, transparent: true, opacity: 0.18, depthWrite: false }));
pick.visible = false;
scene.add(pick);
const meshes = {};
const loader = new STLLoader();
let framed = false;

function colorOf(group) {
  return group === "frame" ? state.colors.frame : group === "devices" ? "#1A1B1D" : group === "hardware" ? "#A3A6AA"
    : group === "inserts" ? state.colors.insert || "#F7F7F4" : state.colors.panel;
}
function material(group) {
  const metal = group === "hardware";
  return new THREE.MeshStandardMaterial({ color: colorOf(group), roughness: metal ? 0.3 : 0.6, metalness: metal ? 0.8 : 0 });
}
function recolor() { for (const [g, m] of Object.entries(meshes)) m.material.color.set(colorOf(g)); }
const GROUPS = [["frame", "Frame"], ["plates", "Top, base and feet"], ["sides", "Side panels"], ["rear", "Rear covers"],
  ["fronts", "Faceplates"], ["inserts", "Light bars and tags"], ["hardware", "Screw heads"], ["rails", "Rails and trays"], ["devices", "Devices"]];
const shown = new Set(GROUPS.map(([g]) => g));
const done = {};   // group -> { key, bom, errors } of its last render
function setMesh(group, stl) {
  if (meshes[group]) { scene.remove(meshes[group]); meshes[group].geometry.dispose(); delete meshes[group]; }
  if (!stl) return;
  const geom = loader.parse(stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength));
  geom.computeVertexNormals();
  const m = new THREE.Mesh(geom, material(group));
  m.castShadow = true;
  m.visible = shown.has(group);
  meshes[group] = m;
  scene.add(m);
}
function bounds(group) {
  const box = new THREE.Box3();
  Object.entries(meshes).filter(([g, m]) => m.visible && (!group || g === group)).forEach(([, m]) => box.expandByObject(m));
  return box;
}
function highlight() {
  const b = bounds("frame");
  if (selected === null || b.isEmpty() || !state.rows[selected]) { pick.visible = false; return; }
  const k = rowAt(selected), n = span(state.rows[selected]);
  pick.scale.set(b.max.x - b.min.x + 4, b.max.y - b.min.y + 4, n * U - 1);
  pick.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (k + n / 2) * U);
  pick.visible = true;
}
// a click on the rack (not an orbit drag) selects the U under the pointer
const ray = new THREE.Raycaster();
let downAt = null;
canvas.addEventListener("pointerdown", (e) => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener("pointerup", (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObjects(Object.values(meshes).filter((m) => m.visible))[0];
  if (!hit) { if (selected !== null) select(selected); return; }
  const k = Math.floor(hit.point.z / U);
  const i = state.rows.findIndex((row, j) => k >= rowAt(j) && k < rowAt(j) + span(row));
  if (i >= 0 && i !== selected) select(i);
});
const VIEWS = { iso: [-1.25, -2.05, 0.9], front: [0, -2.7, 0.2], side: [2.7, 0, 0.2], back: [0, 2.7, 0.2], top: [0, -0.03, 2.7] };   // times the rack diagonal
let view = "iso";
function frameCamera() {
  const box = bounds();
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
  const d = VIEWS[view];
  controls.target.copy(c);
  camera.position.set(c.x + size * d[0], c.y + size * d[1], c.z + size * d[2]);
  ground.position.z = box.min.z - 0.3;
  sun.position.set(c.x - size * 0.6, c.y - size * 0.9, c.z + size * 2.2);
  sun.target.position.copy(c);
  framed = true;
  updateSize(box);
}
for (const b of document.querySelectorAll("#views button")) b.addEventListener("click", () => {
  view = b.dataset.view;
  document.querySelectorAll("#views button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  frameCamera();
});
// Keep the rack centred in the space between the two panels on wide screens.
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  const cs = getComputedStyle(document.documentElement);
  const shift = w > 900 ? (parseFloat(cs.getPropertyValue("--pw-r")) - parseFloat(cs.getPropertyValue("--pw-l"))) / 2 : 0;
  camera.setViewOffset(w, h, shift, 0, w, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

// ---- render pipeline ---------------------------------------------------------------
let generation = 0;
let blocked = false;   // the configuration won't print: downloads are off until it does
async function renderPreview() {
  const gen = ++generation;
  const fast = $("fast").checked;
  const key = JSON.stringify(scadParams({ detail: !fast })) + (logoSvg ? logoSvg.length : "");
  if (issues.some((x) => x.level === "error")) { report([], ""); return; }   // the site knows already: no need to ask OpenSCAD
  const groups = GROUPS.map(([g]) => g).filter((g) => shown.has(g) && done[g]?.key !== key);
  for (const [i, g] of groups.entries()) {
    setStatus(`Rendering ${GROUPS.find((x) => x[0] === g)[1].toLowerCase()} (${i + 1} of ${groups.length})…`, "busy");
    const r = await scad(scadParams({ part: `preview-${g}`, detail: !fast }));
    if (gen !== generation) return;          // a newer change superseded this render
    if (r.ok) setMesh(g, r.stl);              // on failure keep the last good mesh
    done[g] = { key, bom: r.bom || "", errors: r.errors || [] };
    if (!framed && r.ok) frameCamera();
  }
  const current = GROUPS.map(([g]) => done[g]).filter((d) => d?.key === key);
  report([...new Set(current.flatMap((d) => d.errors))], current.map((d) => d.bom).find(Boolean) || "");
  updateSize(bounds());
  highlight();
}
function report(modelErrors, bom) {
  blocked = issues.some((x) => x.level === "error") || modelErrors.length > 0;
  showErrors(modelErrors);
  if (bom) $("bom").textContent = bom.replace(/^BOM \d+U: /, "");
  $("zip").disabled = blocked;
  $("zip").title = blocked ? "Fix the problems listed first" : "";
  renderParts();
  setStatus(blocked ? "Won’t print: see the issues" : ($("fast").checked ? "Fast preview" : "Ready to print"), blocked ? "bad" : "");
}
function setStatus(t, cls = "") { const s = $("status"); s.textContent = t; s.className = `pill status ${cls}`; }
function showErrors(list) {
  const box = $("errors");
  box.hidden = !list.length;
  box.innerHTML = "";
  if (list.length) box.append(el("strong", {}, "The model says:"), el("ul", {}, ...list.map((e) => el("li", {}, e))));
}
function renderIssues() {
  $("issues").replaceChildren(...(issues.length ? [issueList(issues)] : []));
  const n = issues.length, errs = issues.filter((x) => x.level === "error").length;
  const b = $("issue-count");
  b.hidden = !n;
  b.className = `btn issue-btn ${errs ? "error" : "warn"}`;
  b.textContent = errs ? `${errs} problem${errs > 1 ? "s" : ""}${n > errs ? `, ${n - errs} warning${n - errs > 1 ? "s" : ""}` : ""}` : `${n} warning${n > 1 ? "s" : ""}`;
}
$("issue-count").addEventListener("click", () => { const x = issues.find((y) => y.i !== null); if (x) { if (selected !== x.i) select(x.i); } else { if (selected !== null) select(selected); $("issues").scrollIntoView({ block: "nearest" }); } });
function updateSize(box) {
  $("rack-title").textContent = `${state.rack_u}U · ${state.rack_d} mm deep`;
  const s = box.isEmpty() ? null : box.getSize(new THREE.Vector3());
  $("rack-size").textContent = `${s ? `${Math.round(s.x)} × ${Math.round(s.y)} × ${Math.round(s.z)} mm outside · ` : ""}${usedU()} of ${state.rack_u} U used`;
}

// ---- parts list (mirrors the rows) ------------------------------------------------------------
function partsList() {
  const s = segs(), list = [];
  const push = (name, qty, params) => { const e = list.find((x) => x.name === name); if (e) e.qty += qty; else list.push({ name, qty, params }); };
  push("Fit test (print first: nuts, M6 holes, splice, inserts, cap)", 1, { part: "fit-test" });
  const rails = (name, device, extra = {}) => { push(`${name}, left`, 1, { part: "rail", device, right: false, ...extra }); push(`${name}, right`, 1, { part: "rail", device, right: true, ...extra }); };
  s.forEach((n, i) => {
    const p = `Post, ${n}U piece ${i + 1}`;
    if (state.led_strip) {
      push(`${p}, front left (strip slot, U numbers)`, 1, { part: "post", piece: i, right: false });
      push(`${p}, rear right`, 1, { part: "post", piece: i, right: false, front: false });
    } else push(`${p}, front left + rear right`, 2, { part: "post", piece: i, right: false });
    push(`${p}, front right + rear left`, 2, { part: "post", piece: i, right: true });
    if (state.led_strip) push(`Status strip carrier, ${n}U piece ${i + 1}`, 1, { part: "strip-carrier", piece: i });
  });
  push("Cross beam, top", 2, { part: "cross-beam" });
  push("Cross beam, base", 2, { part: "cross-beam", base: true });
  push("Side beam, top (grip)", 2, { part: "side-beam", grip: true });
  push("Side beam, base", 2, { part: "side-beam", grip: false });
  push("Top plate", 1, { part: "top-plate" });
  push(state.fan === "base" ? "Base plate (fan)" : "Base plate", 1, { part: "base-plate" });
  if (state.side !== "none") s.forEach((n, i) => push(`Side panel, ${n}U piece ${i + 1}`, 2, { part: "side-panel", piece: i }));
  const starts = s.map((_, i) => s.slice(0, i).reduce((a, b) => a + b, 0));
  s.forEach((_, i) => {
    const n = (i === s.length - 1 ? state.rack_u : starts[i + 1] + 1) - (i === 0 ? 0 : starts[i] + 1);
    push(`Nut cassette ${i + 1}, front (rack nuts, ${n}U)`, 4, { part: "cassette", piece: i, back: false });
    push(`Nut cassette ${i + 1}, back (rail + side beam nuts)`, 4, { part: "cassette", piece: i, back: true });
  });
  const topBlank = state.front_logo ? state.rows.map((r, i) => r[0][0] === "blank" ? i : -1).reduce((a, b) => Math.max(a, b), -1) : -1;
  state.rows.forEach((r, i) => {
    const [f, m] = r, k = f[0];
    if (k === "keystone") { push(`Keystone patch panel, ${f[1]} ports`, 1, { part: "keystone-panel", keystone_ports: f[1] }); if (state.led_strip) push("Light bar", 1, { part: "light-bar" }); }
    else if (k === "blank" || (k === "empty" && state.fill_blanks)) push(i === topBlank ? "Blank, 1U with logo (print face up)" : "Blank, 1U", 1, { part: "blank", logo: i === topBlank });
    else if (isDevice(k)) {
      for (let p = 0; p < span(r); p++) push(`${DEVICES[k]}: faceplate${span(r) > 1 ? `, U ${p + 1} of ${span(r)}` : ""}`, 1, { part: "device-front", device: k, piece: p });
      if (span(r) === 1 && state.led_strip) push("Light bar", 1, { part: "light-bar" });
      if (hasTag(k)) push(`Name tag "${tagName(i)}"`, 1, { part: "name-tag", device: k, name: tagName(i) });
    }
    if (m[0] === "rails") rails(`${DEVICES[k]}: rail`, k);
    if (m[0] === "shelf") { rails(`${DEVICES[k]}: shelf rail`, k); push(`${DEVICES[k]}: shelf${m[1] ? " with brick bay" : ""}${m[2] ? " and controller cradle" : ""}`, 1, { part: "device-shelf", device: k, bay: !!m[1], cradle: !!m[2] }); }
    if (m[0] === "caddy" || m[0] === "tray") rails("Tray rail", "keystone");
    if (m[0] === "caddy") push(`Brick caddy, ${m[1]} brick${m[1] === 1 ? "" : "s"}${m[2] ? " + controller cradle" : ""}`, 1, { part: "brick-caddy", bricks: m[1], cradle: !!m[2] });
    if (m[0] === "tray") push("Cable tray", 1, { part: "cable-tray" });
  });
  const { kit, tie } = frameRails();
  for (let j = 0; j < kit.length; j++) rails("Frame rail (ties the post joint)", "");
  for (let j = 0; j < tie.length; j++) rails("Frame rail tie (behind a taller device)", "", { tie: true });
  const backs = [];
  state.rows.forEach((r) => { for (let j = 0; j < span(r); j++) backs.push(r[2][0]); });
  const count = (b) => backs.filter((x) => x === b).length;
  if (count("vent")) push("Rear cover, 1U, vented", count("vent"), { part: "rear-cover", slot: false });
  if (count("slots")) push("Rear cover, 1U, cable slots", count("slots"), { part: "rear-cover", slot: true });
  if (count("solid")) push("Rear cover, 1U, solid", count("solid"), { part: "rear-cover", slot: false, solid: true });
  if (count("switch")) push("Switch tray (TL-SG108E, ports out the back)", count("switch"), { part: "switch-tray" });
  if (!count("vent") && !count("slots") && !count("solid")) push("Cable clip (rear rack holes)", 6, { part: "cable-clip" });
  if (state.filters) push("Filter frame (top/base)", 2, { part: "filter-retainer" });
  if (state.feet_h > 0) push("Foot", 4, { part: "foot" });
  push("Corner screw cap (top frame)", 4, { part: "cap" });
  return list;
}
const FILAMENT = {
  frame: ["post", "cross-beam", "side-beam", "cap", "strip-carrier"],
  panel: ["device-front", "blank", "keystone-panel", "rear-cover", "side-panel", "top-plate", "base-plate", "switch-tray", "hp-front", "foot"],
  insert: ["light-bar", "name-tag"],
};
function filament(p) { return Object.keys(FILAMENT).find((f) => FILAMENT[f].includes(p.params.part)) || "any"; }
const FILAMENT_LABEL = { frame: "Frame colour", panel: "Panel colour", insert: "Insert colour", any: "Any colour (hidden inside)" };
function byFilament(list) { return ["frame", "panel", "insert", "any"].map((f) => [f, list.filter((p) => filament(p) === f)]).filter(([, l]) => l.length); }
function slug(t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }
function renderParts() {
  const tb = $("parts");
  tb.innerHTML = "";
  const list = partsList();
  $("parts-count").textContent = `${list.reduce((a, p) => a + p.qty, 0)} pieces`;
  for (const [f, group] of byFilament(list)) {
    const sw = el("span", { className: "swatch" });
    if (f !== "any") sw.style.background = state.colors[f] || "#F7F7F4";
    const count = group.reduce((a, p) => a + p.qty, 0);
    tb.append(el("tr", { className: "group" }, el("th", { colSpan: 3, scope: "colgroup" }, sw, `${FILAMENT_LABEL[f]} · ${count}`)));
    for (const p of group) {
      const b = el("button", { type: "button", className: "btn", disabled: blocked, title: blocked ? "Fix the problems listed first" : "", "aria-label": `Download the STL: ${p.name}` }, "STL");
      b.addEventListener("click", async () => {
        b.disabled = true; b.textContent = "…";
        const r = await scad(scadParams({ ...p.params, detail: true }));
        b.disabled = blocked; b.textContent = "STL";
        if (r.ok && r.stl) save(new Blob([r.stl], { type: "model/stl" }), `${slug(p.name)}.stl`);
        else showErrors(r.errors?.length ? r.errors : [`${p.name}: nothing to print with these options`]);
      });
      tb.append(el("tr", {}, el("td", {}, p.name), el("td", { className: "qty" }, `× ${p.qty}`), el("td", {}, b)));
    }
  }
}
let zipping = false, cancelZip = false;
$("zip").addEventListener("click", async () => {
  const btn = $("zip");
  if (zipping) { cancelZip = true; btn.textContent = "Stopping…"; return; }   // the button cancels while it runs
  const list = partsList(), zip = new JSZip(), failed = [];
  zipping = true; cancelZip = false;
  for (const [i, p] of list.entries()) {
    if (cancelZip) break;
    btn.textContent = `Rendering ${i + 1} of ${list.length}… (click to stop)`;
    const r = await scad(scadParams({ ...p.params, detail: true }));
    if (r.ok && r.stl) zip.file(`${filament(p)}/${String(i + 1).padStart(2, "0")}-${slug(p.name)}-x${p.qty}.stl`, r.stl);
    else failed.push(`${p.name}: ${(r.errors || ["no output"]).join("; ")}`);
  }
  if (cancelZip) { zipping = false; btn.textContent = "Download all STLs (zip)"; setStatus("Download stopped"); return; }
  if (failed.length) { showErrors(failed); zip.file("FAILED.txt", `These parts did not render and are missing:\n${failed.join("\n")}\n`); }
  if (logoSvg) zip.file("logo.svg", logoSvg);
  zip.file("config.json", JSON.stringify(state, null, 2));
  zip.file("README.txt", `Rack parts, one folder per filament (frame, panel, insert, any). Quantities are in the file names (-xN).\nHardware: ${$("bom").textContent}\nConfiguration: config.json${failed.length ? "\nSome parts are missing: see FAILED.txt" : ""}\n`);
  save(await zip.generateAsync({ type: "blob" }), "rack-parts.zip");
  zipping = false; btn.disabled = blocked; btn.textContent = "Download all STLs (zip)";
});
function save(blob, name) {
  const a = el("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---- share link -----------------------------------------------------------------------
function saveLink() {
  const c = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  window.history.replaceState(null, "", `?c=${encodeURIComponent(c)}`);
}
$("share").addEventListener("click", async () => {
  saveLink();
  try { await navigator.clipboard.writeText(location.href); $("share").textContent = "Link copied"; }
  catch { $("share").textContent = "Copy it from the address bar"; }
  setTimeout(() => ($("share").textContent = "Copy link"), 2500);
});

// ---- wiring ---------------------------------------------------------------------------
let timer;
function changed(rebuildControls = false, first = false, fromHistory = false) {
  normalize();
  if (selected !== null && selected >= state.rows.length) selected = null;
  issues = validate();
  if (rebuildControls) renderControls();
  renderGrid();
  renderInspector();
  renderIssues();
  renderParts();
  updateSize(bounds());
  highlight();
  if (!first) saveLink();   // the address only carries a configuration once you change something
  if (!fromHistory) snapshot();
  clearTimeout(timer);
  timer = setTimeout(renderPreview, first ? 0 : 400);
}
$("undo").addEventListener("click", undo);
$("redo").addEventListener("click", redo);
$("fast").addEventListener("change", () => renderPreview());
for (const [g, label] of GROUPS) {
  const box = el("input", { type: "checkbox", id: `show-${g}`, checked: true });
  box.addEventListener("change", () => {
    if (box.checked) shown.add(g); else shown.delete(g);
    if (meshes[g]) meshes[g].visible = box.checked;
    renderPreview();
  });
  $("show").append(el("label", { htmlFor: `show-${g}` }, box, label));
}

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
changed(false, true);
