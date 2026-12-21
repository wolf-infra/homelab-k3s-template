import {
  type RackState,
  OPTIONS,
  SCHEMA,
  applyPreset,
  byFilament,
  decodeLink,
  defaultRow,
  encodeLink,
  frameRails,
  initialState,
  issueCount,
  linkSearch,
  normalize,
  partsList,
  scadParams,
  segs,
  tagName,
  usedU,
  validate,
} from './rack';
import site from './site-links.json';

// site-links.json comes from running site/app.js itself (scripts/site-links.mjs).
const issues = (s: RackState) => validate(s).map((x) => [x.level, x.i, x.zone, x.msg]);
const open = (c: string) => initialState(`?c=${encodeURIComponent(c)}`);

describe('share links (same format as site/app.js)', () => {
  it('encodes the defaults exactly as the site does', () => {
    const s = initialState('');
    expect(encodeLink(s)).toBe(site.defaultLink);
    expect(issues(s)).toEqual(site.defaultIssues);
    expect(scadParams(s)).toEqual(site.defaultParams);
  });

  it('round-trips a link made by the site, non-ASCII text included', () => {
    const s = open(site.customLink);
    expect(s.logo_text).toBe('Café ✓ é');
    expect(encodeLink(s)).toBe(site.customLink);
    expect(issues(s)).toEqual(site.customIssues);
    expect(scadParams(s)).toEqual(site.customParams);
  });

  it('reads an old `layout` link like the site, dropping junk', () => {
    const s = open(site.legacyLink);
    expect(encodeLink(s)).toBe(site.legacyDecoded);
    expect(issues(s)).toEqual(site.legacyIssues);
    expect(s.rows[0][0]).toEqual(['hp-mini', 'alpha']);
  });

  it('keeps the defaults for a broken link', () => {
    expect(encodeLink(initialState('?c=%%%not-base64'))).toBe(site.defaultLink);
    expect(encodeLink(initialState(`?c=${btoa('{"rows": 3')}`))).toBe(site.defaultLink);
  });

  it('writes ?c= with the link URL-encoded', () => {
    const s = initialState('');
    expect(linkSearch(s)).toBe(`?c=${encodeURIComponent(site.defaultLink)}`);
    expect(decodeLink(encodeLink(s))).toEqual(JSON.parse(JSON.stringify(s)));
  });

  it('treats link rows as untrusted', () => {
    const raw = {
      rack_u: 99,
      rack_d: 'x',
      printer: 'nope',
      nameplates: 'yes',
      colors: { frame: 'red', panel: '#000000' },
      rows: [
        [['hp-mini', '<script>alert(1)</script>'], ['rails'], ['vent']],
        [['keystone', 5], ['caddy', 9, 'true'], ['slots']],
        [['toaster'], ['none'], ['vent']],
        'nope',
      ],
    };
    const s = open(btoa(JSON.stringify(raw)));
    expect(s.rack_u).toBe(16);
    expect(s.rack_d).toBe(230);
    expect(s.printer).toBe('mega-pro');
    expect(s.nameplates).toBe(false);
    expect(s.colors).toEqual({ frame: '#F3F1EC', panel: '#000000', insert: '#F7F7F4' });
    expect(s.rows[0][0]).toEqual(['hp-mini', 'scriptaler']);
    expect(s.rows[1]).toEqual([['keystone', 8], ['caddy', 4, false], ['slots']]);
    expect(s.rows.length).toBe(16); // the 2 valid rows + 14 empty U
    expect(usedU(s)).toBe(16);
  });
});

describe('SCHEMA', () => {
  it('has unique keys, each in a group', () => {
    const keys = OPTIONS.map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect('group' in SCHEMA[0]).toBe(true);
  });

  it('applies a style and keeps the insert colour', () => {
    const s = initialState('');
    s.colors.insert = '#123456';
    applyPreset(s, 'monolith');
    expect(s).toMatchObject({
      preset: 'monolith',
      pattern: 'louvre',
      vents: 'full',
      top_style: 'minimal',
    });
    expect(s.colors).toEqual({ frame: '#5A5E65', panel: '#1E2023', insert: '#F7F7F4' });
  });
});

describe('validate', () => {
  it('flags an overfull rack', () => {
    const s = initialState('');
    s.rows.push(defaultRow(s, 'hp-mini'));
    normalize(s);
    const list = validate(s);
    expect(list[0].msg).toContain('needs 7 U');
    expect(issueCount(list)).toBe('1 problem, 1 warning');
  });

  it('fixes a wide device on a shelf and a solid cover behind a PC', () => {
    const s = initialState('');
    s.rows[0][1] = ['shelf', false, false];
    s.rows[0][2] = ['solid'];
    const list = validate(s).filter((x) => x.i === 0);
    expect(list.map((x) => x.zone)).toEqual([1, 2]);
    for (const x of list) x.fix!(s);
    expect(s.rows[0][1]).toEqual(['rails']);
    expect(s.rows[0][2]).toEqual(['vent']);
    expect(validate(s)).toEqual([]);
  });

  it('asks for the status strip controller, on the caddy', () => {
    const s = initialState('');
    s.rows[4][1][2] = false; // the switch shelf had the cradle
    const x = validate(s).find((y) => y.msg.includes('no controller'))!;
    expect(x.i).toBe(5);
    x.fix!(s);
    expect(validate(s)).toEqual([]);
  });

  it('flags a narrow device, a too-deep rack and too many bricks', () => {
    const s = initialState('');
    s.rows[0] = [['nuc', ''], ['rails'], ['switch']];
    s.rows[5][1] = ['caddy', 4, true];
    s.rack_d = 160;
    const msgs = validate(s).map((x) => x.msg);
    expect(msgs).toContain('NUC is narrow: it sits on a shelf.');
    expect(msgs).toContain('The switch tray at the back runs into NUC.');
    expect(msgs.some((m) => m.startsWith('HP Mini is 175 mm deep'))).toBe(true);
    expect(msgs).toContain("4 bricks don't fit this width: 3 at most.");
  });

  it('counts warnings alone', () => {
    expect(issueCount([{ level: 'warn', i: null, zone: null, msg: '' }])).toBe('1 warning');
  });
});

describe('parts', () => {
  it('lists the reference build', () => {
    const s = initialState('');
    const list = partsList(s);
    const qty = (name: string) => list.find((p) => p.name === name)?.qty;
    expect(segs(s)).toEqual([3, 3]);
    expect(qty('Light bar')).toBe(6);
    expect(qty('Rear cover, 1U, vented')).toBe(4);
    expect(qty('Rear cover, 1U, cable slots')).toBe(2);
    expect(list.filter((p) => p.params.part === 'name-tag').map((p) => p.params['name'])).toEqual([
      'node-01',
      'node-02',
      'node-03',
      'node-04',
    ]);
    expect(byFilament(list).map(([f]) => f)).toEqual(['frame', 'panel', 'insert', 'any']);
    expect(frameRails(s)).toEqual({ kit: [], tie: [] });
  });

  it('names tags from the hostname, else node-NN', () => {
    const s = initialState('');
    s.rows[1][0][1] = 'web';
    expect([0, 1, 2, 4].map((i) => tagName(s, i))).toEqual(['node-01', 'web', 'node-03', '']);
  });

  it('adds frame rails at an empty post joint, and feet, filters and a fan', () => {
    const s = initialState('');
    s.rows[2] = [['empty'], ['none'], ['vent']];
    Object.assign(s, { feet_h: 10, filters: true, fan: 'base', led_strip: false, side: 'none' });
    const names = partsList(s).map((p) => p.name);
    expect(frameRails(s).kit).toEqual([2]);
    expect(names).toContain('Frame rail (ties the post joint), left');
    expect(names).toContain('Foot');
    expect(names).toContain('Filter frame (top/base)');
    expect(names).toContain('Base plate (fan)');
    expect(names).toContain('Post, 3U piece 1, front left + rear right');
    expect(names.some((n) => n.startsWith('Side panel'))).toBe(false);
  });
});
