// Bundles the entrance (tools/intro/intro.js) with the parts of three.js it uses into one minified ES
// module, site/vendor/mo-intro.js. Run after changing intro.js: node tools/intro/build.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [path.join(here, 'intro.js')],
  outfile: path.join(here, '..', '..', 'site', 'vendor', 'mo-intro.js'),
  bundle: true, format: 'esm', minify: true, target: ['es2020'], legalComments: 'eof',
  banner: { js: '/* Mo.Studio entrance: tools/intro/intro.js with three.js r187 (MIT, three.js authors), bundled by tools/intro/build.mjs */' },
});
console.log('built site/vendor/mo-intro.js');
