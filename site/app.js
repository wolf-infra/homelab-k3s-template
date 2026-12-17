// Rack configurator: options -> OpenSCAD (in a worker) -> three.js preview + STL downloads.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ---- options (keys and defaults mirror rack-lib.scad) -----------------------------
const DEVICES = {
  "hp-mini": "HP EliteDesk / ProDesk Mini", "lenovo-tiny": "Lenovo ThinkCentre Tiny",
  "dell-micro": "Dell OptiPlex Micro", nuc: "Intel / ASUS NUC", pi: "Raspberry Pi 4 / 5 (case)",
  sg108e: "TP-Link TL-SG108E switch", custom: "Custom size",
  keystone: "Keystone patch panel, 8 ports", blank: "Blank (vented)", empty: "Leave free",
};
const PANELS = ["blank", "empty", "keystone"];   // layout items without a device (is_panel in rack-lib.scad)
const DEVICE_H = { "hp-mini": 34, "lenovo-tiny": 34.5, "dell-micro": 36, nuc: 54, pi: 30, sg108e: 25 }; // heights, as in rack-lib.scad

const SCHEMA = [
  { group: "Printer and size", open: true },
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
  { group: "Finish", open: true },
  { key: "preset", label: "Style", type: "seg", def: "classic", options: { classic: "Classic", monolith: "Monolith", studio: "Studio" } },
  { key: "colors", label: "Filament colours", type: "colors", def: { frame: "#F3F1EC", panel: "#232427", insert: "#F7F7F4" } },
  { key: "vents", label: "Vent style", type: "select", def: "grade", options: {
    grade: "Grade: openings shrink into dimples", radial: "Radial", fade: "Fade from a corner", band: "Band",
    full: "Full grill", solid: "Solid" } },
  { key: "pattern", label: "Vent shape", type: "select", def: "hex", options: {
    hex: "Hexagon", circle: "Circle", slot: "Slot", louvre: "Louvre", diamond: "Diamond", flute: "Fluted" } },
  { key: "hex_d", label: "Cell size (mm)", type: "range", def: 9, min: 6, max: 14, step: 0.5 },
  { key: "grade_min", label: "Fade: smallest hexagon", type: "range", def: 0.6, min: 0.2, max: 1, step: 0.05, when: (s) => s.vents === "grade",
    help: "1 = no fade; lower fades the open hexagons out more." },
  { key: "ring", label: "Closed dimples around the vents", type: "range", def: 0.2, min: 0, max: 0.3, step: 0.02, when: (s) => !["full", "solid"].includes(s.vents),
    help: "Closed hexagons where the open ones end; 0 = none." },
  { key: "fade_cut", label: "Open area", type: "range", def: 0.62, min: 0.3, max: 0.9, step: 0.02, when: (s) => !["full", "solid"].includes(s.vents) },
  { key: "top_style", label: "Top plate", type: "select", def: "grill-logo", options: {
    "grill-logo": "Grill with logo", logo: "Solid with logo", minimal: "Solid, small engraved logo", honeycomb: "Grill, no logo" } },
  { key: "logo_text", label: "Logo text", type: "text", def: "HOMELAB", when: (s) => s.top_style !== "honeycomb" },
  { key: "medallion", label: "Logo frame", type: "select", def: "pill", options: { pill: "Pill", rounded: "Rounded rectangle", circle: "Circle", none: "None" },
    when: (s) => !["honeycomb", "minimal"].includes(s.top_style) },
  { key: "front_logo", label: "Logo on the top front blank too", type: "toggle", def: false },
  { key: "front_text", label: "Name on the top frame", type: "text", def: "" },
  { key: "u_numbers", label: "U numbers on the post", type: "toggle", def: true },
  { group: "Faceplates" },
  { key: "window_style", label: "Device window", type: "seg", def: "open", options: { open: "Open", grill: "Grill" } },
  { key: "nameplates", label: "Name tags (white stencil inserts)", type: "toggle", def: true },
  { key: "led_strip", label: "Status light strip (light bars)", type: "toggle", def: true },
  { key: "window_align", label: "Window side", type: "seg", def: "right", options: { left: "Left", right: "Right" }, when: (s) => s.nameplates },
  { key: "front_screws", label: "Screws per faceplate", type: "seg", def: "middle", options: { middle: "2", outer: "4" } },
  { key: "custom_device", label: "Custom device w, d, h (mm)", type: "vec3", def: [150, 150, 40], names: ["width", "depth", "height"],
    when: (s) => s.layout.some((r) => r[0] === "custom") },
  { key: "keystone_ports", label: "Keystone panel ports", type: "seg", def: 8, options: { 4: "4", 6: "6", 8: "8 (4 + 4)" }, num: true,
    when: (s) => s.layout.some((r) => r[0] === "keystone") },
  { key: "switch_tray", label: "Switch tray at the back of the top U", type: "toggle", def: false },
  { key: "fill_blanks", label: "Fill unused U with blanks", type: "toggle", def: true },
  { group: "Sides, rear and feet" },
  { key: "side", label: "Side panels", type: "seg", def: "magnet", options: { magnet: "Magnetic", none: "Open frame" } },
  { key: "side_vents", label: "Side vents", type: "seg", def: "all", options: { lower: "Lower", all: "All", none: "None" },
    when: (s) => s.side !== "none" },
  { key: "rear", label: "Rear", type: "seg", def: "cover", options: { cover: "Vented covers", open: "Open" } },
  { key: "rear_slots", label: "Rear cable slots", type: "select", def: "bottom", options: { bottom: "Bottom U (+ top U)", pieces: "Bottom of every post piece", top: "Top U only" },
    when: (s) => s.rear === "cover" },
  { key: "fan", label: "Fan", type: "seg", def: "none", options: { none: "None", base: "140 mm in the base" } },
  { key: "filters", label: "Dust filter frames", type: "toggle", def: false },
  { key: "feet_h", label: "Feet (mm)", type: "range", def: 0, min: 0, max: 30, step: 1, help: "10 mm for looks, 15–18 mm with a base fan. They press into the base corners." },
  { key: "feet_inset", label: "Feet set back (mm)", type: "range", def: 0, min: 0, max: 10, step: 1, help: "6 mm leaves a shadow gap: the rack floats.", when: (s) => s.feet_h > 0 },
];
// What each style sets (mirrors pick() in rack-lib.scad). Choosing a style resets these controls.
const PRESETS = {
  classic: { pattern: "hex", vents: "grade", ring: 0.2, grade_min: 0.6, top_style: "grill-logo", medallion: "pill", hex_d: 9, side_vents: "all", colors: { frame: "#F3F1EC", panel: "#232427", insert: "#F7F7F4" } },
  monolith: { pattern: "louvre", vents: "full", ring: 0, top_style: "minimal", medallion: "none", hex_d: 9, side_vents: "all", colors: { frame: "#5A5E65", panel: "#1E2023", insert: "#F7F7F4" } },
  studio: { pattern: "circle", vents: "full", ring: 0, top_style: "grill-logo", medallion: "rounded", hex_d: 7, side_vents: "all", colors: { frame: "#F3F1EC", panel: "#56626E", insert: "#F7F7F4" } },
};
// The reference build: four mini PCs, the switch, a keystone patch panel (bottom to top)
const DEFAULT_LAYOUT = [["hp-mini"], ["hp-mini"], ["hp-mini"], ["hp-mini"], ["sg108e"], ["keystone"]];

// ---- state -----------------------------------------------------------------------
const state = { layout: structuredClone(DEFAULT_LAYOUT) };
for (const o of SCHEMA) if (o.key) state[o.key] = structuredClone(o.def);
let logoSvg = null;
const hostname = (t) => String(t ?? "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 10);

// A shared link is untrusted input: take only known keys, each checked against its type.
function loadLink(raw) {
  if (typeof raw !== "object" || raw === null) return;
  for (const s of SCHEMA) {
    if (!s.key || !Object.hasOwn(raw, s.key)) continue;
    const v = raw[s.key];
    if (s.type === "select" || s.type === "seg") { if (Object.hasOwn(s.options, v)) state[s.key] = s.num ? Number(v) : v; }
    else if (s.type === "toggle") state[s.key] = v === true;
    else if (s.type === "text") state[s.key] = String(v).slice(0, 40);
    else if (s.type === "vec3") { if (Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(+n))) state[s.key] = v.map(Number); }
    else if (s.type === "colors") { for (const k of ["frame", "panel", "insert"]) if (/^#[0-9a-f]{6}$/i.test(v?.[k])) state.colors[k] = v[k]; }
    else { const n = Number(v); if (Number.isFinite(n)) state[s.key] = Math.min(s.max ?? n, Math.max(s.min ?? n, n)); }
  }
  if (Array.isArray(raw.layout)) state.layout = raw.layout.filter((r) => Array.isArray(r) && Object.hasOwn(DEVICES, r[0])).slice(0, 24)
    .map((r) => [r[0], Math.min(4, Math.max(1, Math.round(Number(r[1]) || 1))), hostname(r[2])]);
}
try {
  const c = new URLSearchParams(location.search).get("c");
  if (c) loadLink(JSON.parse(decodeURIComponent(escape(atob(c)))));
} catch { /* a broken link: keep the defaults */ }

function scadParams(extra = {}) {
  const p = {};
  for (const o of SCHEMA) if (o.key && o.key !== "colors") p[o.key] = state[o.key];
  p.layout = state.layout.map((r) => (r[0] === "blank" || r[0] === "empty") ? [r[0], r[1] || 1] : [r[0]]);   // keystone: [k]
  p.show_sides = true;
  p.tags = state.layout.map((r, i) => hasTag(r[0]) ? tagName(i) : "");   // stencil names in the preview
  return { ...p, ...extra };
}

// ---- controls (right panel) -----------------------------------------------------------
const $ = (id) => document.getElementById(id);
const openGroups = new Set(SCHEMA.filter((o) => o.group && o.open).map((o) => o.group));
// The panels are rebuilt on every change: put the keyboard focus back where it was.
function keepFocus(fn) {
  const id = document.activeElement?.id;
  fn();
  if (id) document.getElementById(id)?.focus({ preventScroll: true });
}
function renderControls() {
  keepFocus(() => {
    const root = $("controls");
    root.innerHTML = "";
    let body;
    for (const o of SCHEMA) {
      if (o.group) {
        const d = el("details", { className: "sect", open: openGroups.has(o.group) }, el("summary", {}, el("h2", {}, o.group)));
        d.addEventListener("toggle", () => { if (d.open) openGroups.add(o.group); else openGroups.delete(o.group); });
        body = el("div", { className: "fields" });
        d.append(body); root.append(d);
        continue;
      }
      if (o.when && !o.when(state)) continue;
      body.append(control(o));
    }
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
    input = el("div", { className: `seg${opts.length <= 3 ? " grow" : ""}`, role: "group", "aria-label": o.label },
      ...opts.map(([k, t], i) => {
        const b = el("button", { type: "button", id: `${id}-${i}`, "aria-pressed": String(String(k) === String(v)) }, t);
        b.addEventListener("click", () => {
          if (o.key === "preset") { const p = structuredClone(PRESETS[k]); Object.assign(state, p, { colors: { ...state.colors, ...p.colors } }); recolor(); }
          set(o.type === "useg" || o.num ? Number(k) : k);
        });
        return b;
      }));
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
    input.addEventListener("change", () => set(o.type === "text" ? input.value.slice(0, 40) : Number(input.value), false));
  }
  const f = el(wrap, { className: "field", htmlFor: wrap === "label" ? id : undefined }, label, input);
  if (o.help) f.append(el("small", {}, typeof o.help === "function" ? o.help(state) : o.help));
  return f;
}

// ---- layout editor (left panel, top U first) ----------------------------------------
// Same rule as dev_u() in rack-lib.scad
function rowU(r) {
  if (PANELS.includes(r[0])) return r[0] === "keystone" ? 1 : r[1] || 1;
  const h = r[0] === "custom" ? state.custom_device[2] : DEVICE_H[r[0]];
  return Math.max(1, Math.ceil((h + 9) / 44.45));
}
const usedU = () => state.layout.reduce((a, r) => a + rowU(r), 0);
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
  keepFocus(() => {
    const ol = $("layout");
    ol.innerHTML = "";
    const used = usedU(), rows = [];
    let u = 1;
    state.layout.forEach((r, i) => {
      const span = rowU(r);
      const sel = el("select", { id: `slot-${i}`, "aria-label": `Device at U${u}` },
        ...Object.entries(DEVICES).map(([k, t]) => el("option", { value: k, selected: k === r[0] }, t)));
      sel.addEventListener("change", () => { state.layout[i] = [sel.value, rowU([sel.value, 1]), r[2]]; changed(true); });
      const del = el("button", { type: "button", className: "x", id: `slot-x-${i}`, "aria-label": `Remove the device at U${u}` }, "✕");
      del.addEventListener("click", () => { state.layout.splice(i, 1); changed(true); });
      const extra = [];
      if (r[0] === "blank" || r[0] === "empty") {
        const n = el("input", { type: "number", id: `slot-u-${i}`, min: 1, max: 4, value: span, "aria-label": "Height in U" });
        n.addEventListener("change", () => { state.layout[i][1] = Math.min(4, Math.max(1, Math.round(Number(n.value) || 1))); changed(true); });
        extra.push(n, el("span", { className: "meta" }, "U high"));
      }
      if (hasTag(r[0])) {
        const name = el("input", { type: "text", id: `slot-name-${i}`, maxLength: 10, placeholder: tagName(i), value: r[2] || "",
          "aria-label": "Hostname on the name tag", pattern: "[A-Za-z0-9._\\-]*", className: "hostname" });
        name.addEventListener("change", () => { state.layout[i][2] = name.value = hostname(name.value); changed(); });
        extra.push(name);
      }
      const li = el("li", { className: `slot${u + span - 1 > state.rack_u ? " over" : ""}` },
        el("span", { className: "u" }, span > 1 ? `U${u + span - 1}–${u}` : `U${u}`), sel, del);
      if (extra.length) li.append(el("div", { className: "row2" }, ...extra));
      rows.push(li);
      u += span;
    });
    if (used < state.rack_u) rows.push(el("li", { className: "slot free" }, el("span", { className: "u" }, `U${state.rack_u}`),
      `${state.rack_u - used} U free${state.fill_blanks ? ", filled with blanks" : ""}`));
    ol.append(...rows.reverse());
    $("layout-u").textContent = `${used} / ${state.rack_u} U`;
    $("layout-u").style.color = used > state.rack_u ? "var(--error)" : "";
  });
}
// The device picker: a dialog with categories, search and one card per device. A new device goes on top.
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
  custom: "Any box: set its width, depth and height under Faceplates.", sg108e: "TP-Link TL-SG108E, ports to the front, on a shelf.",
  keystone: "Keystone jacks (4, 6 or 8) with a caddy for the power bricks behind.", blank: "A vented filler plate.", empty: "Leave the space open." };
let pickerCat = "all";
function deviceIcon(k) {   // a small front view: the plate, its window or jacks, its height in U
  const n = rowU([k, 1]), h = 12 * n + 4;
  const inner = k === "keystone" ? [0, 1, 2, 3, 5, 6, 7, 8].map((i) => `<rect x="${9 + i * 5.2}" y="5" width="4" height="6" rx="0.6"/>`).join("")
    : k === "blank" ? Array.from({ length: 9 }, (_, i) => `<circle cx="${12 + i * 5}" cy="${h / 2}" r="1.3"/>`).join("")
    : k === "empty" ? "" : `<rect x="8" y="4" width="${k === "pi" ? 22 : k === "sg108e" ? 34 : 44}" height="${h - 8}" rx="1.5"/>`;
  return `<svg viewBox="0 0 60 ${h}" width="60" height="${h}" aria-hidden="true"><rect x="1" y="1" width="58" height="${h - 2}" rx="3" class="plate${k === "empty" ? " ghost" : ""}"/><g class="cut">${inner}</g></svg>`;
}
function renderPicker() {
  const q = $("picker-q").value.trim().toLowerCase();
  $("picker-cats").replaceChildren(...[["all", "All devices", CATEGORIES.flatMap((c) => c[2])], ...CATEGORIES].map(([id, title, keys]) => {
    const b = el("button", { type: "button", "aria-pressed": String(id === pickerCat) }, title, el("span", { className: "meta" }, String(keys.length)));
    b.addEventListener("click", () => { pickerCat = id; renderPicker(); });
    return b;
  }));
  const cats = CATEGORIES.filter(([id]) => pickerCat === "all" || id === pickerCat);
  const grid = $("picker-grid");
  grid.innerHTML = "";
  for (const [, title, keys] of cats) {
    const match = keys.filter((k) => !q || `${DEVICES[k]} ${NOTE[k]} ${title}`.toLowerCase().includes(q));
    if (!match.length) continue;
    grid.append(el("h3", {}, title), el("div", { className: "cards" }, ...match.map((k) => {
      const icon = el("span", { className: "icon" }); icon.innerHTML = deviceIcon(k);
      const b = el("button", { type: "button", className: "card", id: `add-${k}` }, icon,
        el("span", { className: "txt" }, el("strong", {}, DEVICES[k]), el("span", {}, NOTE[k])), el("span", { className: "u-tag" }, `${rowU([k, 1])}U`));
      b.addEventListener("click", () => { state.layout.push(PANELS.includes(k) && k !== "keystone" ? [k, 1] : [k]); $("picker").close(); changed(true); });
      return b;
    })));
  }
  if (!grid.children.length) grid.append(el("p", { className: "meta" }, `No device matches “${q}”. Try “Custom” for any box.`));
}
$("add-open").addEventListener("click", () => { $("picker-q").value = ""; renderPicker(); $("picker").showModal(); $("picker-q").focus(); });
$("picker-x").addEventListener("click", () => $("picker").close());
$("picker").addEventListener("click", (e) => { if (e.target === $("picker")) $("picker").close(); });   // click on the backdrop
$("picker-q").addEventListener("input", renderPicker);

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
// What the viewer shows: each group is its own OpenSCAD render, made only while it's shown.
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
function bounds() {
  const box = new THREE.Box3();
  Object.values(meshes).filter((m) => m.visible).forEach((m) => box.expandByObject(m));
  return box;
}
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
  const used = usedU();
  if (used > state.rack_u) {   // known here already: no need to ask OpenSCAD
    report([`The layout needs ${used} U but the rack has ${state.rack_u} U: remove a device or raise the height.`], "");
    return;
  }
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
}
function report(errors, bom) {
  blocked = errors.length > 0;
  showErrors(errors);
  $("bom").textContent = bom ? bom.replace(/^BOM \d+U: /, "") : "–";
  $("zip").disabled = blocked;
  $("zip").title = blocked ? "Fix the problems listed above first" : "";
  renderParts();
  setStatus(blocked ? "Won’t print: see the list" : ($("fast").checked ? "Fast preview" : "Ready to print"), blocked ? "bad" : "");
}
function setStatus(t, cls = "") { const s = $("status"); s.textContent = t; s.className = `pill status ${cls}`; }
function showErrors(list) {
  const box = $("errors");
  box.hidden = !list.length;
  box.innerHTML = "";
  if (list.length) box.append(el("strong", {}, "This configuration won’t print as set:"), el("ul", {}, ...list.map((e) => el("li", {}, e))));
}
function updateSize(box) {
  $("rack-title").textContent = `${state.rack_u}U · ${state.rack_d} mm deep`;
  const s = box.isEmpty() ? null : box.getSize(new THREE.Vector3());
  $("rack-size").textContent = `${s ? `${Math.round(s.x)} × ${Math.round(s.y)} × ${Math.round(s.z)} mm outside · ` : ""}${usedU()} of ${state.rack_u} U used`;
}

// ---- parts list --------------------------------------------------------------------
function segs() {
  const n = Math.ceil(state.rack_u / 4);
  return Array.from({ length: n }, (_, i) => Math.floor(state.rack_u / n) + (i < state.rack_u % n ? 1 : 0));
}
function partsList() {
  const s = segs(), list = [];
  list.push({ name: "Fit test (print first: nuts, M6 holes, splice, inserts, cap)", qty: 1, params: { part: "fit-test" } });
  const rails = (name, qty, device) => {
    list.push({ name: `${name}, left`, qty, params: { part: "rail", device, right: false } });
    list.push({ name: `${name}, right`, qty, params: { part: "rail", device, right: true } });
  };
  s.forEach((n, i) => {
    const p = `Post, ${n}U piece ${i + 1}`;
    if (state.led_strip) {
      list.push({ name: `${p}, front left (strip slot, U numbers)`, qty: 1, params: { part: "post", piece: i, right: false } });
      list.push({ name: `${p}, rear right`, qty: 1, params: { part: "post", piece: i, right: false, front: false } });
    } else list.push({ name: `${p}, front left + rear right`, qty: 2, params: { part: "post", piece: i, right: false } });
    list.push({ name: `${p}, front right + rear left`, qty: 2, params: { part: "post", piece: i, right: true } });
    if (state.led_strip) list.push({ name: `Status strip carrier, ${n}U piece ${i + 1}`, qty: 1, params: { part: "strip-carrier", piece: i } });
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
      rails("Keystone row: rail", q, "keystone");
      list.push({ name: "Brick caddy (3 power bricks + the status light controller)", qty: q, params: { part: "brick-caddy" } });
      if (state.led_strip) list.push({ name: "Keystone patch panel: light bar", qty: q, params: { part: "light-bar" } });
      continue;
    }
    for (let p = 0; p < devU[k]; p++)
      list.push({ name: `${DEVICES[k]}: faceplate${devU[k] > 1 ? `, U ${p + 1} of ${devU[k]}` : ""}`, qty: q, params: { part: "device-front", device: k, piece: p } });
    if (devU[k] === 1) {   // open bezel plates: white inserts, printed separately
      if (state.led_strip) list.push({ name: `${DEVICES[k]}: light bar`, qty: q, params: { part: "light-bar" } });
      if (hasTag(k)) state.layout.forEach((r, i) => {
        if (r[0] === k) list.push({ name: `${DEVICES[k]}: name tag "${tagName(i)}"`, qty: 1, params: { part: "name-tag", device: k, name: tagName(i) } });
      });
    }
    rails(`${DEVICES[k]}: rail`, q, k);
    if (!["hp-mini", "lenovo-tiny", "dell-micro"].includes(k)) list.push({ name: `${DEVICES[k]}: drop-in shelf`, qty: q, params: { part: "device-shelf", device: k } });
  }
  blanks += state.fill_blanks ? Math.max(0, state.rack_u - usedU()) : 0;
  const logo = state.front_logo && state.layout.some((r) => r[0] === "blank") ? 1 : 0;   // the top blank of the topmost blank row
  if (blanks - logo) list.push({ name: "Blank, 1U", qty: blanks - logo, params: { part: "blank" } });
  if (logo) list.push({ name: "Blank, 1U with logo (print face up)", qty: 1, params: { part: "blank", logo: true } });
  if (state.switch_tray) list.push({ name: "Switch tray (TL-SG108E)", qty: 1, params: { part: "switch-tray" } });
  if (state.filters) list.push({ name: "Filter frame (top/base)", qty: 2, params: { part: "filter-retainer" } });
  if (state.feet_h > 0) list.push({ name: "Foot", qty: 4, params: { part: "foot" } });
  list.push({ name: "Corner screw cap (top frame)", qty: 4, params: { part: "cap" } });
  if (state.rear !== "cover") list.push({ name: "Cable clip (rear rack holes)", qty: 6, params: { part: "cable-clip" } });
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
    const slotted = new Set([...(state.rear_slots === "top" ? [] : state.rear_slots === "bottom" ? [0] : starts), ...(state.switch_tray ? [] : [state.rack_u - 1])]).size;
    if (slotted) list.push({ name: "Rear cover, 1U with cable slots", qty: slotted, params: { part: "rear-cover", slot: true } });
    if (total > slotted) list.push({ name: "Rear cover, 1U", qty: total - slotted, params: { part: "rear-cover", slot: false } });
  }
  return list;
}
// Which filament each part prints in: the visible frame, the panels and plates, the white
// inserts, or anything (hidden inside the rack).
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
      const b = el("button", { type: "button", className: "btn", disabled: blocked, title: blocked ? "Fix the problems listed above first" : "", "aria-label": `Download the STL: ${p.name}` }, "STL");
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
function changed(rebuildControls = false, first = false) {
  if (rebuildControls) renderControls();
  renderLayout();
  renderParts();
  updateSize(bounds());
  if (!first) saveLink();   // the address only carries a configuration once you change something
  clearTimeout(timer);
  timer = setTimeout(renderPreview, first ? 0 : 400);
}
$("fast").addEventListener("change", () => renderPreview());
for (const [g, label] of GROUPS) {
  const box = el("input", { type: "checkbox", id: `show-${g}`, checked: true });
  box.addEventListener("change", () => {
    if (box.checked) shown.add(g); else shown.delete(g);
    if (meshes[g]) meshes[g].visible = box.checked;
    renderPreview();   // renders only a group that's shown but out of date; the results of the others stay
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
