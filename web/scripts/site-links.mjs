// Runs the pure part of site/app.js (catalogue, schema, rows, links, validate, scadParams) in node
// and prints fixtures the Angular port must reproduce exactly (models/rack.spec.ts). Regenerate with
//   node scripts/site-links.mjs ../site/app.js > src/app/features/configurator/models/site-links.json
// The line ranges below follow site/app.js; adjust them if that file moves things around.
import fs from 'node:fs';
const lines = fs.readFileSync(process.argv[2], 'utf8').split('\n');
// skip lines 151-154: reading location.search
const body = [...lines.slice(7, 150), ...lines.slice(154, 216), ...lines.slice(346, 354)].join(
  '\n',
);
const fresh = () =>
  new Function(
    body +
      `
return { state, loadLink, normalize, validate, scadParams, enc: () => btoa(unescape(encodeURIComponent(JSON.stringify(state)))),
  dec: (c) => JSON.parse(decodeURIComponent(escape(atob(c)))) };`,
  )();
const issues = (a) => a.validate().map((x) => [x.level, x.i, x.zone, x.msg]);
const out = {};

let a = fresh();
a.normalize();
out.defaultLink = a.enc();
out.defaultIssues = issues(a);
out.defaultParams = a.scadParams();

a.state.printer = 'bambu';
a.state.rack_u = 8;
a.state.logo_text = 'Café ✓ é';
a.state.colors.frame = '#112233';
a.state.preset = 'studio';
a.state.rows[0][0][1] = 'srv-01';
a.state.rows.push([['custom', 'box'], ['shelf', true, true], ['solid']]);
a.state.custom_device = [150, 150, 80];
a.normalize();
out.customLink = a.enc();
out.customIssues = issues(a);
out.customParams = a.scadParams();

// a link from an older site version: `layout` instead of `rows`, plus junk to drop
out.legacyLink = btoa(
  JSON.stringify({
    rack_u: 6,
    printer: 'nope',
    hex_d: 99,
    layout: [['hp-mini', 1, 'al pha!'], ['blank', 2], ['keystone'], ['nope']],
  }),
);
a = fresh();
a.loadLink(a.dec(out.legacyLink));
a.normalize();
out.legacyDecoded = a.enc();
out.legacyIssues = issues(a);

console.log(JSON.stringify(out, null, 1));
