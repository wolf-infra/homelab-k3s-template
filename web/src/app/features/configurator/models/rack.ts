// The rack model: catalogue, options (SCHEMA), rows, share links, validation and the parts list.
// A faithful port of site/app.js: pure functions over a RackState, no DOM. Keep it in step with
// hardware/3d-prints/rack-lib.scad (scripts/check-params.py checks the keys and devices in CI).

export type Vec3 = [number, number, number];
export interface Colors {
  frame: string;
  panel: string;
  insert: string;
}

// ---- rows: one per U (a taller device spans several), bottom to top ------------------------
// [front, middle, back], each [kind, ...args], as `slots` in rack-lib.scad:
//   front  [device, hostname] | ["keystone", ports] | ["blank"] | ["empty"]
//   middle ["rails"] | ["shelf", bay, cradle] | ["caddy", bricks, cradle] | ["tray"] | ["none"]
//   back   ["vent"] | ["slots"] | ["solid"] | ["switch"] | ["open"]
export type Front = [kind: string, arg?: string | number];
export type Middle = [kind: string, a?: number | boolean, cradle?: boolean];
export type Back = [kind: string];
export type Row = [Front, Middle, Back];

export interface RackState {
  rows: Row[];
  printer: string;
  custom_bed: Vec3;
  standard: string;
  custom_w: number;
  rack_u: number;
  rack_d: number;
  preset: string;
  colors: Colors;
  vents: string;
  pattern: string;
  top_style: string;
  logo_text: string;
  hex_d: number;
  grade_min: number;
  ring: number;
  fade_cut: number;
  medallion: string;
  front_logo: boolean;
  front_text: string;
  u_numbers: boolean;
  window_style: string;
  nameplates: boolean;
  led_strip: boolean;
  window_align: string;
  front_screws: string;
  custom_device: Vec3;
  fill_blanks: boolean;
  side: string;
  magnets: string;
  side_vents: string;
  rear: string;
  fan: string;
  feet_h: number;
  feet_inset: number;
  filters: boolean;
}
export type OptionKey = Exclude<keyof RackState, 'rows'>;

// ---- catalogue (sizes mirror device() in rack-lib.scad) ------------------------------
export const DEVICES: Record<string, string> = {
  'hp-mini': 'HP EliteDesk / ProDesk Mini',
  'lenovo-tiny': 'Lenovo ThinkCentre Tiny',
  'dell-micro': 'Dell OptiPlex Micro',
  nuc: 'Intel / ASUS NUC',
  pi: 'Raspberry Pi 4 / 5 (case)',
  sg108e: 'TP-Link TL-SG108E switch',
  custom: 'Custom size',
  keystone: 'Keystone patch panel',
  blank: 'Blank (vented)',
  empty: 'Empty U',
};
export const SHORT: Record<string, string> = {
  'hp-mini': 'HP Mini',
  'lenovo-tiny': 'Lenovo Tiny',
  'dell-micro': 'Dell Micro',
  nuc: 'NUC',
  pi: 'Raspberry Pi',
  sg108e: 'TL-SG108E',
  custom: 'Custom',
  keystone: 'Keystone panel',
  blank: 'Blank',
  empty: 'Empty',
};
export const DEV: Record<string, Vec3> = {
  'hp-mini': [177.8, 175, 34],
  'lenovo-tiny': [179, 183, 34.5],
  'dell-micro': [182, 178, 36],
  nuc: [117, 112, 54],
  pi: [92, 63, 30],
  sg108e: [158, 101, 25],
};
const REAR_EXHAUST = ['hp-mini', 'lenovo-tiny', 'dell-micro', 'nuc'];
const PANELS = ['blank', 'empty', 'keystone'];
export const U = 44.45;

// ---- options -----------------------------------------------------------------------
type Pred = (s: RackState) => boolean;
interface OptBase {
  label: string;
  fine?: boolean;
  when?: Pred;
  help?: string | ((s: RackState) => string);
}
export type Option = OptBase &
  (
    | { key: OptionKey; type: 'select' | 'seg'; def: string; options: Record<string, string> }
    | { key: OptionKey; type: 'vec3'; def: Vec3; names: string[] }
    | {
        key: OptionKey;
        type: 'number' | 'range';
        def: number;
        min: number;
        max: number;
        step: number;
      }
    | { key: OptionKey; type: 'useg'; def: number; choices: number[]; min: number; max: number }
    | { key: OptionKey; type: 'toggle'; def: boolean }
    | { key: OptionKey; type: 'text'; def: string }
    | { key: 'colors'; type: 'colors'; def: Colors }
  );
export interface Group {
  group: string;
  open?: boolean;
}
export type SchemaEntry = Group | Option;

export const SCHEMA: SchemaEntry[] = [
  { group: 'Setup', open: true },
  {
    key: 'printer',
    label: 'Printer',
    type: 'select',
    def: 'mega-pro',
    options: {
      'mega-pro': 'Anycubic Mega Pro (210 mm)',
      ender3: 'Creality Ender 3 (220 mm)',
      'prusa-mk4': 'Prusa MK4 (250 × 210 mm)',
      bambu: 'Bambu Lab A1 / P1S / X1 (256 mm)',
      custom: 'Custom bed',
    },
  },
  {
    key: 'custom_bed',
    label: 'Bed x, y, z (mm)',
    type: 'vec3',
    def: [210, 210, 205],
    names: ['x', 'y', 'z'],
    when: (s) => s.printer === 'custom',
  },
  {
    key: 'standard',
    label: 'Rack width',
    type: 'seg',
    def: 'narrow',
    options: { narrow: 'Narrow', custom: 'Custom' }, // 10inch: hidden until its nut channel fits (ROADMAP)
    help: (s) =>
      s.standard === 'narrow'
        ? '192 mm opening: HP, Lenovo and Dell mini PCs, NUCs, a Pi, an 8-port switch. Prints on any bed from 210 mm.'
        : s.standard === '10inch'
          ? '222 mm opening, standard 10-inch rack holes: fits 10-inch rack gear. Needs a 256 mm bed.'
          : 'Any opening: the site warns if the faceplates no longer fit your bed.',
  },
  {
    key: 'custom_w',
    label: 'Opening between the posts (mm)',
    type: 'number',
    def: 192,
    min: 160,
    max: 260,
    step: 1,
    when: (s) => s.standard === 'custom',
  },
  { key: 'rack_u', label: 'Height', type: 'useg', def: 6, choices: [4, 6, 8, 10], min: 2, max: 16 },
  {
    key: 'rack_d',
    label: 'Depth (mm)',
    type: 'number',
    def: 230,
    min: 160,
    max: 240,
    step: 5,
    help: 'Front of the front posts to the back of the rear posts.',
  },
  { group: 'Look', open: true },
  {
    key: 'preset',
    label: 'Style',
    type: 'seg',
    def: 'classic',
    options: { classic: 'Classic', monolith: 'Monolith', studio: 'Studio' },
  },
  {
    key: 'colors',
    label: 'Filament colours',
    type: 'colors',
    def: { frame: '#F3F1EC', panel: '#232427', insert: '#F7F7F4' },
  },
  {
    key: 'vents',
    label: 'Vent style',
    type: 'select',
    def: 'grade',
    options: {
      grade: 'Grade: openings shrink into dimples',
      radial: 'Radial',
      fade: 'Fade from a corner',
      band: 'Band',
      full: 'Full grill',
      solid: 'Solid',
    },
  },
  {
    key: 'pattern',
    label: 'Vent shape',
    type: 'select',
    def: 'hex',
    options: {
      hex: 'Hexagon',
      circle: 'Circle',
      slot: 'Slot',
      louvre: 'Louvre',
      diamond: 'Diamond',
      flute: 'Fluted',
    },
  },
  {
    key: 'top_style',
    label: 'Top plate',
    type: 'select',
    def: 'grill-logo',
    options: {
      'grill-logo': 'Grill with logo',
      logo: 'Solid with logo',
      minimal: 'Solid, small engraved logo',
      honeycomb: 'Grill, no logo',
    },
  },
  {
    key: 'logo_text',
    label: 'Logo text',
    type: 'text',
    def: 'HOMELAB',
    when: (s) => s.top_style !== 'honeycomb',
  },
  {
    key: 'hex_d',
    label: 'Cell size (mm)',
    type: 'range',
    def: 9,
    min: 6,
    max: 14,
    step: 0.5,
    fine: true,
  },
  {
    key: 'grade_min',
    label: 'Fade: smallest hexagon',
    type: 'range',
    def: 0.6,
    min: 0.2,
    max: 1,
    step: 0.05,
    when: (s) => s.vents === 'grade',
    fine: true,
    help: '1 = no fade; lower fades the open hexagons out more.',
  },
  {
    key: 'ring',
    label: 'Closed dimples around the vents',
    type: 'range',
    def: 0.2,
    min: 0,
    max: 0.3,
    step: 0.02,
    when: (s) => !['full', 'solid'].includes(s.vents),
    fine: true,
    help: 'Closed hexagons where the open ones end; 0 = none.',
  },
  {
    key: 'fade_cut',
    label: 'Open area',
    type: 'range',
    def: 0.62,
    min: 0.3,
    max: 0.9,
    step: 0.02,
    when: (s) => !['full', 'solid'].includes(s.vents),
    fine: true,
  },
  {
    key: 'medallion',
    label: 'Logo frame',
    type: 'select',
    def: 'pill',
    options: { pill: 'Pill', rounded: 'Rounded rectangle', circle: 'Circle', none: 'None' },
    when: (s) => !['honeycomb', 'minimal'].includes(s.top_style),
    fine: true,
  },
  {
    key: 'front_logo',
    label: 'Logo on the top front blank too',
    type: 'toggle',
    def: false,
    fine: true,
  },
  { key: 'front_text', label: 'Name on the top frame', type: 'text', def: '', fine: true },
  { key: 'u_numbers', label: 'U numbers on the post', type: 'toggle', def: true, fine: true },
  { group: 'Faceplates' },
  {
    key: 'window_style',
    label: 'Device window',
    type: 'seg',
    def: 'open',
    options: { open: 'Open', grill: 'Grill' },
  },
  { key: 'nameplates', label: 'Name tags (white stencil inserts)', type: 'toggle', def: true },
  { key: 'led_strip', label: 'Status light strip (light bars)', type: 'toggle', def: true },
  {
    key: 'window_align',
    label: 'Window side',
    type: 'seg',
    def: 'right',
    options: { left: 'Left', right: 'Right' },
    when: (s) => s.nameplates,
    fine: true,
  },
  {
    key: 'front_screws',
    label: 'Screws per faceplate',
    type: 'seg',
    def: 'middle',
    options: { middle: '2', outer: '4' },
    fine: true,
  },
  {
    key: 'custom_device',
    label: 'Custom device w, d, h (mm)',
    type: 'vec3',
    def: [150, 150, 40],
    names: ['width', 'depth', 'height'],
    when: (s) => s.rows.some((r) => r[0][0] === 'custom'),
  },
  { key: 'fill_blanks', label: 'Empty U get a blank plate', type: 'toggle', def: true },
  { group: 'Enclosure' },
  {
    key: 'side',
    label: 'Side panels',
    type: 'seg',
    def: 'magnet',
    options: { magnet: 'Magnetic', none: 'Open frame' },
  },
  {
    key: 'magnets',
    label: 'Magnets (mm)',
    type: 'seg',
    def: '6x2',
    options: { '6x2': '6 × 2', '5x2': '5 × 2' },
    when: (s) => s.side !== 'none',
  },
  {
    key: 'side_vents',
    label: 'Side vents',
    type: 'seg',
    def: 'all',
    options: { lower: 'Lower', all: 'All', none: 'None' },
    when: (s) => s.side !== 'none',
  },
  {
    key: 'rear',
    label: 'Back of a new U',
    type: 'seg',
    def: 'cover',
    options: { cover: 'Vented cover', open: 'Open' },
  },
  {
    key: 'fan',
    label: 'Fan',
    type: 'seg',
    def: 'none',
    options: { none: 'None', base: '140 mm in the base' },
  },
  {
    key: 'feet_h',
    label: 'Feet (mm)',
    type: 'range',
    def: 0,
    min: 0,
    max: 30,
    step: 1,
    help: '10 mm for looks, 15–18 mm with a base fan. They press into the base corners.',
  },
  {
    key: 'feet_inset',
    label: 'Feet set back (mm)',
    type: 'range',
    def: 0,
    min: 0,
    max: 10,
    step: 1,
    help: '6 mm leaves a shadow gap: the rack floats.',
    when: (s) => s.feet_h > 0,
    fine: true,
  },
  { key: 'filters', label: 'Dust filter frames', type: 'toggle', def: false, fine: true },
];
export const OPTIONS = SCHEMA.filter((o): o is Option => 'key' in o);

// What each style sets (mirrors pick() in rack-lib.scad). Choosing a style resets these controls.
export const PRESETS: Record<string, Partial<RackState> & { colors: Colors }> = {
  classic: {
    pattern: 'hex',
    vents: 'grade',
    ring: 0.2,
    grade_min: 0.6,
    top_style: 'grill-logo',
    medallion: 'pill',
    hex_d: 9,
    side_vents: 'all',
    colors: { frame: '#F3F1EC', panel: '#232427', insert: '#F7F7F4' },
  },
  monolith: {
    pattern: 'louvre',
    vents: 'full',
    ring: 0,
    top_style: 'minimal',
    medallion: 'none',
    hex_d: 9,
    side_vents: 'all',
    colors: { frame: '#5A5E65', panel: '#1E2023', insert: '#F7F7F4' },
  },
  studio: {
    pattern: 'circle',
    vents: 'full',
    ring: 0,
    top_style: 'grill-logo',
    medallion: 'rounded',
    hex_d: 7,
    side_vents: 'all',
    colors: { frame: '#F3F1EC', panel: '#56626E', insert: '#F7F7F4' },
  },
};

/** Apply a style: the preset's options, its colours over the current ones. */
export function applyPreset(s: RackState, name: string): void {
  const p = structuredClone(PRESETS[name]);
  Object.assign(s, p, { colors: { ...s.colors, ...p.colors }, preset: name });
}

// ---- derived values ---------------------------------------------------------------------
export const innerW = (s: RackState) =>
  s.standard === '10inch' ? 222.25 : s.standard === 'custom' ? s.custom_w : 192;
export const dims = (s: RackState, k: string): Vec3 => (k === 'custom' ? s.custom_device : DEV[k]);
export const isDevice = (k: string) => !PANELS.includes(k);
export const isWide = (s: RackState, k: string) => isDevice(k) && dims(s, k)[0] >= innerW(s) - 20;
/** How many U a front kind takes. */
export const spanOf = (s: RackState, k: string) =>
  isDevice(k) ? Math.max(1, Math.ceil((dims(s, k)[2] + 9) / U)) : 1;
export const span = (s: RackState, r: Row) => spanOf(s, r[0][0]);
export const maxBricks = (s: RackState) => Math.floor((innerW(s) - 6.4) / 50.4);
export const usedU = (s: RackState) => s.rows.reduce((a, r) => a + span(s, r), 0);
/** The first U (0-based) of row i. */
export const rowAt = (s: RackState, i: number) =>
  s.rows.slice(0, i).reduce((a, r) => a + span(s, r), 0);
const hasCradle = (s: RackState) =>
  s.rows.some((r) => ['shelf', 'caddy'].includes(r[1][0]) && r[1][2]);
// cords leave where the bricks are
export const backDefault = (s: RackState, k: string): Back =>
  s.rear === 'open' ? ['open'] : ['sg108e', 'keystone'].includes(k) ? ['slots'] : ['vent'];
export const emptyRow = (s: RackState): Row => [['empty'], ['none'], backDefault(s, 'empty')];
export const hostname = (t: unknown) =>
  String(t ?? '')
    .replace(/[^A-Za-z0-9._-]/g, '')
    .slice(0, 10);

/** The engineer's defaults for a dropped item: the middle that carries it and a back that lets it breathe. */
export function defaultRow(s: RackState, k: string, keepBack?: Back): Row {
  const front: Front = k === 'keystone' ? ['keystone', 8] : isDevice(k) ? [k, ''] : [k];
  const middle: Middle =
    k === 'keystone'
      ? ['caddy', Math.min(3, maxBricks(s)), !hasCradle(s)]
      : !isDevice(k)
        ? ['none']
        : isWide(s, k)
          ? ['rails']
          : ['shelf', k === 'sg108e', false];
  if (k === 'sg108e' && !hasCradle(s) && !s.rows.some((r) => r[0][0] === 'keystone'))
    middle[2] = true;
  const back =
    keepBack && !(REAR_EXHAUST.includes(k) && keepBack[0] === 'solid') && keepBack[0] !== 'switch'
      ? keepBack
      : backDefault(s, k);
  return [front, middle, back];
}

/** Pad with empty U up to the height, drop empty U from the top while it overflows. */
export function normalize(s: RackState): void {
  while (usedU(s) < s.rack_u) s.rows.push(emptyRow(s));
  for (let i = s.rows.length - 1; i >= 0 && usedU(s) > s.rack_u; i--)
    if (s.rows[i][0][0] === 'empty') s.rows.splice(i, 1);
}

/** Older links carry `layout`: turn it into rows with the defaults. */
function fromLayout(s: RackState, layout: unknown[]): void {
  s.rows = [];
  for (const it of layout) {
    if (!Array.isArray(it) || !Object.hasOwn(DEVICES, it[0])) continue;
    const n =
      PANELS.includes(it[0]) && it[0] !== 'keystone'
        ? Math.max(1, Math.min(4, Math.round(Number(it[1]) || 1)))
        : 1;
    for (let k = 0; k < n; k++) {
      const r = defaultRow(s, it[0]);
      if (isDevice(it[0])) r[0][1] = hostname(it[2]);
      s.rows.push(r);
    }
  }
}

// ---- state and share links ----------------------------------------------------------------
/** The defaults and the reference build, before normalize(). Key order matches site/app.js. */
function defaults(): RackState {
  const s = { rows: [] } as unknown as RackState;
  const rec = s as unknown as Record<string, unknown>;
  for (const o of OPTIONS) rec[o.key] = structuredClone(o.def);
  fromLayout(s, [['hp-mini'], ['hp-mini'], ['hp-mini'], ['hp-mini'], ['sg108e'], ['keystone']]); // the reference build
  return s;
}

const ZONES = [
  ['keystone', 'blank', 'empty', ...Object.keys(DEV), 'custom'],
  ['rails', 'shelf', 'caddy', 'tray', 'none'],
  ['vent', 'slots', 'solid', 'switch', 'open'],
];

/** A shared link is untrusted input: take only known keys, each checked against its type. */
export function loadLink(s: RackState, raw: unknown): void {
  if (typeof raw !== 'object' || raw === null) return;
  const src = raw as Record<string, unknown>;
  const rec = s as unknown as Record<string, unknown>;
  for (const o of OPTIONS) {
    if (!Object.hasOwn(src, o.key)) continue;
    const v = src[o.key];
    if (o.type === 'select' || o.type === 'seg') {
      if (typeof v === 'string' && Object.hasOwn(o.options, v)) rec[o.key] = v;
    } else if (o.type === 'toggle') rec[o.key] = v === true;
    else if (o.type === 'text') rec[o.key] = String(v).slice(0, 40);
    else if (o.type === 'vec3') {
      if (Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(+n)))
        rec[o.key] = v.map(Number);
    } else if (o.type === 'colors') {
      const c = v as Record<string, unknown> | null;
      for (const k of ['frame', 'panel', 'insert'] as const)
        if (/^#[0-9a-f]{6}$/i.test(String(c?.[k]))) s.colors[k] = String(c?.[k]);
    } else {
      const n = Number(v),
        r = o as { min?: number; max?: number };
      if (Number.isFinite(n)) rec[o.key] = Math.min(r.max ?? n, Math.max(r.min ?? n, n));
    }
  }
  if (Array.isArray(src['rows'])) {
    s.rows = (src['rows'] as unknown[])
      .filter(
        (r): r is unknown[][] =>
          Array.isArray(r) &&
          r.length === 3 &&
          [0, 1, 2].every((z) => Array.isArray(r[z]) && ZONES[z].includes(r[z][0])),
      )
      .slice(0, 24)
      .map(([f, m, b]): Row => [
        f[0] === 'keystone'
          ? ['keystone', [4, 6, 8].includes(Number(f[1])) ? Number(f[1]) : 8]
          : isDevice(f[0] as string)
            ? [f[0] as string, hostname(f[1])]
            : [f[0] as string],
        m[0] === 'caddy'
          ? ['caddy', Math.max(0, Math.min(4, Math.round(Number(m[1]) || 0))), m[2] === true]
          : m[0] === 'shelf'
            ? ['shelf', m[1] === true, m[2] === true]
            : [m[0] as string],
        [b[0] as string],
      ]);
  } else if (Array.isArray(src['layout'])) fromLayout(s, src['layout']);
}

/** The state a page opens with: the defaults, then the `c` link parameter if any. */
export function initialState(search = ''): RackState {
  const s = defaults();
  try {
    const c = new URLSearchParams(search).get('c');
    if (c) loadLink(s, decodeLink(c));
  } catch {
    /* a broken link: keep the defaults */
  }
  normalize(s);
  return s;
}

/** `c` as site/app.js writes it: base64 of the UTF-8 JSON. */
export function encodeLink(s: RackState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}
export function decodeLink(c: string): unknown {
  const bytes = Uint8Array.from(atob(c), (ch) => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
export const linkSearch = (s: RackState) => `?c=${encodeURIComponent(encodeLink(s))}`;

// ---- name tags -----------------------------------------------------------------------------
export const hasTag = (s: RackState, k: string) =>
  s.nameplates && isDevice(k) && !['sg108e', 'pi', 'nuc'].includes(k) && spanOf(s, k) === 1;
export function tagName(s: RackState, i: number): string {
  const r = s.rows[i];
  if (!r || !hasTag(s, r[0][0])) return '';
  if (r[0][1]) return String(r[0][1]);
  const n = s.rows.slice(0, i + 1).filter((x) => hasTag(s, x[0][0])).length;
  return `node-${String(n).padStart(2, '0')}`;
}

/** What OpenSCAD gets: every option but the colours, the rows as `slots`, plus `extra`. */
export function scadParams(
  s: RackState,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const rec = s as unknown as Record<string, unknown>;
  const p: Record<string, unknown> = {};
  for (const o of OPTIONS) if (o.key !== 'colors') p[o.key] = rec[o.key];
  p['slots'] = s.rows.map(([f, m, b], i) => [
    f[0] === 'empty'
      ? [s.fill_blanks ? 'blank' : 'none']
      : isDevice(f[0])
        ? [f[0], tagName(s, i)]
        : f,
    m,
    b,
  ]);
  p['fill_blanks'] = false; // the empty U are in the rows already
  p['show_sides'] = true;
  return { ...p, ...extra };
}

// ---- issues: what won't print, what will run hot --------------------------------------
export interface Issue {
  level: 'error' | 'warn';
  i: number | null;
  zone: number | null;
  msg: string;
  /** Mutates a copy of the state; the store applies it. */
  fix?: (s: RackState) => void;
}

/** Post pieces: at most 4U each, as even as possible. */
export function segs(s: RackState): number[] {
  const n = Math.ceil(s.rack_u / 4);
  return Array.from({ length: n }, (_, i) => Math.floor(s.rack_u / n) + (i < s.rack_u % n ? 1 : 0));
}
// frame rails: a pair either side of every post splice (kit_at in rack-lib.scad), unless a middle
// there already ties the U; inside a taller device they become ties
export function frameRails(s: RackState): { kit: number[]; tie: number[] } {
  const sg = segs(s),
    starts = sg.map((_, i) => sg.slice(0, i).reduce((a, b) => a + b, 0));
  const mid = Math.floor(s.rack_u / 2);
  const at = sg.length > 1 ? starts.slice(1).flatMap((j) => [j - 1, j]) : [mid - 1, mid];
  const midU: number[] = [],
    inside: number[] = [];
  s.rows.forEach((r, i) => {
    const k = rowAt(s, i);
    if (r[1][0] !== 'none') midU.push(k);
    for (let j = 1; j < span(s, r); j++) inside.push(k + j);
  });
  return {
    kit: at.filter((k) => k >= 0 && k < s.rack_u && !midU.includes(k) && !inside.includes(k)),
    tie: at.filter((k) => k >= 0 && k < s.rack_u && inside.includes(k)),
  };
}

export function validate(s: RackState): Issue[] {
  const out: Issue[] = [];
  const add = (
    level: Issue['level'],
    i: number | null,
    zone: number | null,
    msg: string,
    fix?: Issue['fix'],
  ) => out.push({ level, i, zone, msg, fix });
  if (usedU(s) > s.rack_u)
    add(
      'error',
      null,
      null,
      `The layout needs ${usedU(s)} U but the rack has ${s.rack_u} U: remove a device or raise the height.`,
    );
  const room = s.rack_d - 37; // faceplate to the rail stops at the back, about
  s.rows.forEach((r, i) => {
    const [f, m, b] = r,
      k = f[0],
      name = SHORT[k];
    if (isDevice(k)) {
      const d = dims(s, k);
      if (d[1] > room)
        add(
          'error',
          i,
          0,
          `${name} is ${d[1]} mm deep: this rack fits about ${room} mm. Raise the depth.`,
        );
      if (d[0] + 2 >= innerW(s))
        add('error', i, 0, `${name} (${d[0]} mm) is too wide for the ${innerW(s)} mm opening.`);
      if (isWide(s, k) && m[0] !== 'rails')
        add('error', i, 1, `${name} is wide: it sits on rails.`, (x) => {
          x.rows[i][1] = ['rails'];
        });
      if (!isWide(s, k) && m[0] !== 'shelf')
        add('error', i, 1, `${name} is narrow: it sits on a shelf.`, (x) => {
          x.rows[i][1] = ['shelf', false, false];
        });
      if (REAR_EXHAUST.includes(k) && b[0] === 'solid')
        add('error', i, 2, `${name} blows air out the back: a solid cover traps it.`, (x) => {
          x.rows[i][2] = ['vent'];
        });
      if (REAR_EXHAUST.includes(k) && b[0] === 'slots')
        add(
          'warn',
          i,
          2,
          `A cable-slot cover has about 60 % of the vent area behind ${name}.`,
          (x) => {
            x.rows[i][2] = ['vent'];
          },
        );
      if (b[0] === 'switch')
        add('error', i, 2, `The switch tray at the back runs into ${name}.`, (x) => {
          x.rows[i][2] = backDefault(x, k);
        });
    } else {
      if (['rails', 'shelf'].includes(m[0]))
        add(
          'error',
          i,
          1,
          `${m[0] === 'rails' ? 'Rails' : 'A shelf'} without a device in front.`,
          (x) => {
            x.rows[i][1] = ['none'];
          },
        );
      if (b[0] === 'switch' && m[0] !== 'none')
        add('error', i, 2, 'The switch tray at the back needs the middle of this U free.', (x) => {
          x.rows[i][1] = ['none'];
        });
    }
    if (m[0] === 'caddy' && Number(m[1]) > maxBricks(s))
      add('error', i, 1, `${m[1]} bricks don't fit this width: ${maxBricks(s)} at most.`, (x) => {
        x.rows[i][1][1] = maxBricks(x);
      });
  });
  if (s.led_strip) {
    const cradles = s.rows.filter((r) => ['shelf', 'caddy'].includes(r[1][0]) && r[1][2]).length;
    const caddy = s.rows.findIndex((r) => r[1][0] === 'caddy'),
      host = caddy >= 0 ? caddy : s.rows.findIndex((r) => r[1][0] === 'shelf');
    if (!cradles)
      add(
        'error',
        host >= 0 ? host : null,
        host >= 0 ? 1 : null,
        host >= 0
          ? 'The status strip has no controller: put its cradle here.'
          : 'The status strip has no controller: add a brick caddy or a shelf for its cradle, or turn the strip off.',
        host >= 0
          ? (x) => {
              x.rows[host][1][2] = true;
            }
          : undefined,
      );
    if (cradles > 1) add('warn', null, null, `${cradles} controller cradles: one is enough.`);
  }
  const pcs = s.rows.filter((r) =>
    ['hp-mini', 'lenovo-tiny', 'dell-micro'].includes(r[0][0]),
  ).length;
  const places = s.rows.reduce(
    (a, r) => a + (r[1][0] === 'caddy' ? Number(r[1][1]) : r[1][0] === 'shelf' && r[1][1] ? 1 : 0),
    0,
  );
  if (pcs > places)
    add(
      'warn',
      null,
      null,
      `${pcs} mini PCs, ${places} brick place${places === 1 ? '' : 's'}: ${pcs - places} power brick${pcs - places > 1 ? 's stay' : ' stays'} outside the rack.`,
    );
  return out;
}

/** "2 problems, 1 warning" for the toolbar button. */
export function issueCount(list: Issue[]): string {
  const n = list.length,
    errs = list.filter((x) => x.level === 'error').length;
  return errs
    ? `${errs} problem${errs > 1 ? 's' : ''}${n > errs ? `, ${n - errs} warning${n - errs > 1 ? 's' : ''}` : ''}`
    : `${n} warning${n > 1 ? 's' : ''}`;
}

// ---- labels ---------------------------------------------------------------------------------
export const ZONE_NAMES = ['front', 'middle', 'back'];
export function cellText(s: RackState, r: Row, z: number, i: number): [string, string] {
  const [f, m, b] = r;
  if (z === 0) {
    if (f[0] === 'keystone')
      return [SHORT['keystone'], `${f[1]} ports${f[1] === 8 ? ' (4 + 4)' : ''}`];
    if (f[0] === 'empty') return ['Empty U', 'drop a device here'];
    if (f[0] === 'blank') return ['Blank', 'vented plate'];
    return [SHORT[f[0]], tagName(s, i) || `${dims(s, f[0])[1]} mm deep`];
  }
  if (z === 1) {
    if (m[0] === 'rails') return ['Rails', 'under the device'];
    if (m[0] === 'shelf')
      return [
        'Shelf',
        [m[1] && 'brick bay', m[2] && 'controller'].filter(Boolean).join(' + ') || 'plain',
      ];
    if (m[0] === 'caddy')
      return ['Brick caddy', `${m[1]} brick${m[1] === 1 ? '' : 's'}${m[2] ? ' + controller' : ''}`];
    if (m[0] === 'tray') return ['Cable tray', 'vented'];
    return ['Nothing', ''];
  }
  return BACK_TEXT[b[0]];
}
const BACK_TEXT: Record<string, [string, string]> = {
  vent: ['Vented', 'cover'],
  slots: ['Cable slots', 'cover'],
  solid: ['Solid', 'cover'],
  switch: ['Switch tray', 'ports out the back'],
  open: ['Open', 'no cover'],
};
export const BACK_HELP: Record<string, string> = {
  vent: 'A 1U vented cover.',
  slots: 'A cover with cable slots: where cords leave the rack.',
  solid: 'A plain cover, no vents.',
  switch: 'The TL-SG108E on a tray, ports out the back.',
  open: 'No cover in this U.',
};
/** U label of a row: "U3" or "U4–3" (top first, as the stack shows it). */
export function uLabel(s: RackState, i: number, topFirst = true): string {
  const k = rowAt(s, i),
    n = span(s, s.rows[i]);
  if (n === 1) return `U${k + 1}`;
  return topFirst ? `U${k + n}–${k + 1}` : `U${k + 1}–${k + n}`;
}

export function summary(s: RackState, group: string): string {
  const printers: Record<string, string> = {
    'mega-pro': 'Mega Pro',
    ender3: 'Ender 3',
    'prusa-mk4': 'MK4',
    bambu: 'Bambu',
    custom: 'Custom bed',
  };
  return group === 'Setup'
    ? `${printers[s.printer]} · ${s.rack_u}U · ${s.rack_d} mm`
    : group === 'Look'
      ? `${s.preset[0].toUpperCase()}${s.preset.slice(1)}`
      : group === 'Faceplates'
        ? [
            s.window_style === 'open' ? 'Open window' : 'Grill',
            s.nameplates && 'tags',
            s.led_strip && 'light bars',
          ]
            .filter(Boolean)
            .join(' · ')
        : [
            s.side === 'magnet' ? 'Magnetic sides' : 'Open frame',
            s.fan === 'base' ? 'fan' : 'no fan',
            s.feet_h ? `${s.feet_h} mm feet` : 'no feet',
          ].join(' · ');
}

// ---- the catalogue: cards to click or drag onto a U ------------------------------------
export const CATEGORIES: [id: string, title: string, keys: string[]][] = [
  ['mini', 'Mini PCs', ['hp-mini', 'lenovo-tiny', 'dell-micro', 'nuc']],
  ['sbc', 'Single-board computers', ['pi']],
  ['network', 'Switches', ['sg108e']],
  ['patch', 'Patch panels', ['keystone']],
  ['panels', 'Blanks and gaps', ['blank', 'empty']],
  ['custom', 'Custom', ['custom']],
];
export const NOTE: Record<string, string> = {
  'hp-mini': 'EliteDesk / ProDesk G3 to G9 Mini. Open bezel, light bar, name tag.',
  'lenovo-tiny': 'ThinkCentre M7x0q / M9x0q. Open bezel, light bar, name tag.',
  'dell-micro': 'OptiPlex Micro. Open bezel, light bar, name tag.',
  nuc: 'Intel / ASUS NUC on a drop-in shelf.',
  pi: 'Raspberry Pi 4 / 5 in its case, on a shelf.',
  custom: 'Any box: set its width, depth and height under Faceplates.',
  sg108e: 'TP-Link TL-SG108E on a shelf, a power brick behind it.',
  keystone: 'Keystone jacks (4, 6 or 8), a brick caddy and the controller behind.',
  blank: 'A vented filler plate.',
  empty: 'Leave the U free.',
};
export interface Icon {
  h: number;
  ghost: boolean;
  rects: { x: number; y: number; w: number; h: number; rx: number }[];
  circles: { cx: number; cy: number }[];
}
/** A small front view: the plate, its window or jacks, its height in U. */
export function deviceIcon(s: RackState, k: string): Icon {
  const h = 12 * spanOf(s, k) + 4;
  const rects =
    k === 'keystone'
      ? [0, 1, 2, 3, 5, 6, 7, 8].map((i) => ({ x: 9 + i * 5.2, y: 5, w: 4, h: 6, rx: 0.6 }))
      : k === 'blank' || k === 'empty'
        ? []
        : [{ x: 8, y: 4, w: k === 'pi' ? 22 : k === 'sg108e' ? 34 : 44, h: h - 8, rx: 1.5 }];
  const circles =
    k === 'blank' ? Array.from({ length: 9 }, (_, i) => ({ cx: 12 + i * 5, cy: h / 2 })) : [];
  return { h, ghost: k === 'empty', rects, circles };
}

// ---- parts list (mirrors the rows) ------------------------------------------------------------
export interface Part {
  name: string;
  qty: number;
  params: Record<string, unknown> & { part: string };
}
export function partsList(s: RackState): Part[] {
  const sg = segs(s),
    list: Part[] = [];
  const push = (name: string, qty: number, params: Part['params']) => {
    const e = list.find((x) => x.name === name);
    if (e) e.qty += qty;
    else list.push({ name, qty, params });
  };
  push('Fit test (print first: nuts, M6 holes, splice, inserts, cap)', 1, { part: 'fit-test' });
  const rails = (name: string, device: string, extra = {}) => {
    push(`${name}, left`, 1, { part: 'rail', device, right: false, ...extra });
    push(`${name}, right`, 1, { part: 'rail', device, right: true, ...extra });
  };
  sg.forEach((n, i) => {
    const p = `Post, ${n}U piece ${i + 1}`;
    if (s.led_strip) {
      push(`${p}, front left (strip slot, U numbers)`, 1, { part: 'post', piece: i, right: false });
      push(`${p}, rear right`, 1, { part: 'post', piece: i, right: false, front: false });
    } else push(`${p}, front left + rear right`, 2, { part: 'post', piece: i, right: false });
    push(`${p}, front right + rear left`, 2, { part: 'post', piece: i, right: true });
    if (s.led_strip)
      push(`Status strip carrier, ${n}U piece ${i + 1}`, 1, { part: 'strip-carrier', piece: i });
  });
  push('Cross beam, top', 2, { part: 'cross-beam' });
  push('Cross beam, base', 2, { part: 'cross-beam', base: true });
  push('Side beam, top (grip)', 2, { part: 'side-beam', grip: true });
  push('Side beam, base', 2, { part: 'side-beam', grip: false });
  push('Top plate', 1, { part: 'top-plate' });
  push(s.fan === 'base' ? 'Base plate (fan)' : 'Base plate', 1, { part: 'base-plate' });
  if (s.side !== 'none')
    sg.forEach((n, i) =>
      push(`Side panel, ${n}U piece ${i + 1}`, 2, { part: 'side-panel', piece: i }),
    );
  const starts = sg.map((_, i) => sg.slice(0, i).reduce((a, b) => a + b, 0));
  sg.forEach((_, i) => {
    const n = (i === sg.length - 1 ? s.rack_u : starts[i + 1] + 1) - (i === 0 ? 0 : starts[i] + 1);
    push(`Nut cassette ${i + 1}, front (rack nuts, ${n}U)`, 4, {
      part: 'cassette',
      piece: i,
      back: false,
    });
    push(`Nut cassette ${i + 1}, back (rail + side beam nuts)`, 4, {
      part: 'cassette',
      piece: i,
      back: true,
    });
  });
  const topBlank = s.front_logo
    ? s.rows.map((r, i) => (r[0][0] === 'blank' ? i : -1)).reduce((a, b) => Math.max(a, b), -1)
    : -1;
  s.rows.forEach((r, i) => {
    const [f, m] = r,
      k = f[0];
    if (k === 'keystone') {
      push(`Keystone patch panel, ${f[1]} ports`, 1, {
        part: 'keystone-panel',
        keystone_ports: f[1],
      });
      if (s.led_strip) push('Light bar', 1, { part: 'light-bar' });
    } else if (k === 'blank' || (k === 'empty' && s.fill_blanks))
      push(i === topBlank ? 'Blank, 1U with logo (print face up)' : 'Blank, 1U', 1, {
        part: 'blank',
        logo: i === topBlank,
      });
    else if (isDevice(k)) {
      const n = span(s, r);
      for (let p = 0; p < n; p++)
        push(`${DEVICES[k]}: faceplate${n > 1 ? `, U ${p + 1} of ${n}` : ''}`, 1, {
          part: 'device-front',
          device: k,
          piece: p,
        });
      if (n === 1 && s.led_strip) push('Light bar', 1, { part: 'light-bar' });
      if (hasTag(s, k))
        push(`Name tag "${tagName(s, i)}"`, 1, {
          part: 'name-tag',
          device: k,
          name: tagName(s, i),
        });
    }
    if (m[0] === 'rails') rails(`${DEVICES[k]}: rail`, k);
    if (m[0] === 'shelf') {
      rails(`${DEVICES[k]}: shelf rail`, k);
      push(
        `${DEVICES[k]}: shelf${m[1] ? ' with brick bay' : ''}${m[2] ? ' and controller cradle' : ''}`,
        1,
        { part: 'device-shelf', device: k, bay: !!m[1], cradle: !!m[2] },
      );
    }
    if (m[0] === 'caddy' || m[0] === 'tray') rails('Tray rail', 'keystone');
    if (m[0] === 'caddy')
      push(
        `Brick caddy, ${m[1]} brick${m[1] === 1 ? '' : 's'}${m[2] ? ' + controller cradle' : ''}`,
        1,
        { part: 'brick-caddy', bricks: m[1], cradle: !!m[2] },
      );
    if (m[0] === 'tray') push('Cable tray', 1, { part: 'cable-tray' });
  });
  const { kit, tie } = frameRails(s);
  for (let j = 0; j < kit.length; j++) rails('Frame rail (ties the post joint)', '');
  for (let j = 0; j < tie.length; j++)
    rails('Frame rail tie (behind a taller device)', '', { tie: true });
  const backs: string[] = [];
  s.rows.forEach((r) => {
    for (let j = 0; j < span(s, r); j++) backs.push(r[2][0]);
  });
  const count = (b: string) => backs.filter((x) => x === b).length;
  if (count('vent'))
    push('Rear cover, 1U, vented', count('vent'), { part: 'rear-cover', slot: false });
  if (count('slots'))
    push('Rear cover, 1U, cable slots', count('slots'), { part: 'rear-cover', slot: true });
  if (count('solid'))
    push('Rear cover, 1U, solid', count('solid'), { part: 'rear-cover', slot: false, solid: true });
  if (count('switch'))
    push('Switch tray (TL-SG108E, ports out the back)', count('switch'), { part: 'switch-tray' });
  if (!count('vent') && !count('slots') && !count('solid'))
    push('Cable clip (rear rack holes)', 6, { part: 'cable-clip' });
  if (s.filters) push('Filter frame (top/base)', 2, { part: 'filter-retainer' });
  if (s.feet_h > 0) push('Foot', 4, { part: 'foot' });
  push('Corner screw cap (top frame)', 4, { part: 'cap' });
  return list;
}

export type Filament = 'frame' | 'panel' | 'insert' | 'any';
const FILAMENT: Record<Exclude<Filament, 'any'>, string[]> = {
  frame: ['post', 'cross-beam', 'side-beam', 'cap', 'strip-carrier'],
  panel: [
    'device-front',
    'blank',
    'keystone-panel',
    'rear-cover',
    'side-panel',
    'top-plate',
    'base-plate',
    'switch-tray',
    'hp-front',
    'foot',
  ],
  insert: ['light-bar', 'name-tag'],
};
export function filament(p: Part): Filament {
  return (
    (Object.keys(FILAMENT) as (keyof typeof FILAMENT)[]).find((f) =>
      FILAMENT[f].includes(p.params.part),
    ) ?? 'any'
  );
}
export const FILAMENT_LABEL: Record<Filament, string> = {
  frame: 'Frame colour',
  panel: 'Panel colour',
  insert: 'Insert colour',
  any: 'Any colour (hidden inside)',
};
export function byFilament(list: Part[]): [Filament, Part[]][] {
  return (['frame', 'panel', 'insert', 'any'] as Filament[])
    .map((f): [Filament, Part[]] => [f, list.filter((p) => filament(p) === f)])
    .filter(([, l]) => l.length > 0);
}
export const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

// ---- the 3D view's groups ----------------------------------------------------------------
export const GROUPS: [id: string, label: string][] = [
  ['frame', 'Frame'],
  ['plates', 'Top, base and feet'],
  ['sides', 'Side panels'],
  ['rear', 'Rear covers'],
  ['fronts', 'Faceplates'],
  ['inserts', 'Light bars and tags'],
  ['hardware', 'Screw heads'],
  ['rails', 'Rails and trays'],
  ['devices', 'Devices'],
];
