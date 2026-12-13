// The copies in _shared/site/ are the site's own files: this fails as soon as site/brief.js, site/preview.js
// or the lists in content/ change without `bash supabase/sync-site.sh`.
import assert from './assert.ts';
import lists from './site/lists.json' with { type: 'json' };

const repo = (path: string) => new URL(`../../../${path}`, import.meta.url);
const here = (path: string) => new URL(`./site/${path}`, import.meta.url);
const STALE = 'stale copy: run `bash supabase/sync-site.sh` and commit the result';

Deno.test('sync: brief.js and preview.js are byte-for-byte the site\'s', async () => {
  for (const f of ['brief.js', 'preview.js']) {
    assert.equal(await Deno.readTextFile(here(f)), await Deno.readTextFile(repo(`site/${f}`)), `${f}: ${STALE}`);
  }
});

Deno.test('sync: lists.json matches content/shared.json and the photographs on disk', async () => {
  const shared = JSON.parse(await Deno.readTextFile(repo('content/shared.json')));
  const photos = JSON.parse(await Deno.readTextFile(repo('content/photos.json'))).photos as Record<string, unknown>;
  const exists = async (p: string) => { try { return (await Deno.stat(repo(p))).isFile; } catch { return false; } };
  const onDisk: string[] = [];
  for (const name of Object.keys(photos).sort()) {
    if (shared.icons.includes(name) && await exists(`site/img/pv/${name}-360.webp`) && await exists(`site/img/pv/${name}-720.webp`)) onDisk.push(name);
  }
  assert.deepEqual(lists.photos, onDisk, `photos: ${STALE}`);
  assert.deepEqual(lists.icons, shared.icons, `icons: ${STALE}`);
  assert.deepEqual(lists.services, shared.services_order, `services: ${STALE}`);
  assert.deepEqual(lists.languages, shared.languages, `languages: ${STALE}`);
  assert.deepEqual(lists.limits, shared.limits, `limits: ${STALE}`);
});
