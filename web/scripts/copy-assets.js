// Copies what the OpenSCAD worker loads at run time into public/ (gitignored), like
// .github/workflows/pages.yml does for site/: the .scad model from the repo, openscad.js
// (WebAssembly inlined) from node_modules, and the logo font from the system.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(web, 'public');
const copy = (from, to) => {
  mkdirSync(dirname(join(pub, to)), { recursive: true });
  copyFileSync(from, join(pub, to));
};

for (const f of ['rack-lib.scad', 'rack-frame.scad'])
  copy(join(web, '../hardware/3d-prints', f), `scad/${f}`);
copy(join(web, 'node_modules/openscad-wasm/openscad.js'), 'openscad/openscad.js');

// Liberation Sans Bold: apt fonts-liberation (CI), brew --cask font-liberation (macOS), or FONT=/path.
const font = 'LiberationSans-Bold.ttf';
const found = [
  process.env.FONT,
  `/usr/share/fonts/truetype/liberation/${font}`,
  `/usr/share/fonts/liberation-sans/${font}`,
  join(homedir(), 'Library/Fonts', font),
  `/Library/Fonts/${font}`,
].find((p) => p && existsSync(p));
if (found) copy(found, `fonts/${font}`);
else if (!existsSync(join(pub, 'fonts', font)))
  console.warn(
    `copy-assets: ${font} not found (set FONT=/path/to/it): the 3D preview will fail to render.`,
  );
console.log('copy-assets: public/scad, public/openscad' + (found ? ', public/fonts' : ''));
