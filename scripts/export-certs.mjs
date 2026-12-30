// Back up every VRA certificate with its photos (also used for content work).
// Run from the project folder:  node scripts/export-certs.mjs
// Output: content-export/<certificate_id>/info.json + photos + 360/ frames.
// With SUPABASE_SERVICE_ROLE_KEY set, cards and change history go to content-export/_private/.
// Photos already downloaded are skipped.
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

const env = Object.fromEntries(
  fs.readFileSync('.env.local', 'utf8').split('\n')
    .map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')])
);
const secret = env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, secret || env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const OUT = 'content-export';
let failed = 0;
let newPhotos = 0;

// Reads a whole table; Supabase returns at most 1000 rows at a time.
async function all(table, order) {
  const rows = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select('*').order(order).range(rows.length, rows.length + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function download(url, file, label) {
  if (fs.existsSync(file)) return;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    newPhotos++;
  } catch (e) {
    failed++;
    console.warn(`  ${label} failed (${e.message})`);
  }
}

const certs = await all('certificates', 'certificate_id');
for (const cert of certs) {
  const dir = path.join(OUT, cert.certificate_id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'info.json'), JSON.stringify(cert, null, 2));

  const urls = (cert.images && cert.images.length ? cert.images : [cert.image_url]).filter(Boolean);
  for (const [i, url] of urls.entries()) {
    const name = String(i + 1).padStart(2, '0') + '-' + decodeURIComponent(url.split('#')[0].split('/').pop()).replace(/^\d+-/, '');
    await download(url, path.join(dir, name), `${cert.certificate_id}: photo ${i + 1}`);
  }

  const frames = cert.spin_images ?? [];
  if (frames.length) fs.mkdirSync(path.join(dir, '360'), { recursive: true });
  for (const [i, url] of frames.entries()) {
    await download(url, path.join(dir, '360', url.split('#')[0].split('/').pop()), `${cert.certificate_id}: 360 frame ${i + 1}`);
  }
  console.log(`${cert.certificate_id}  ${cert.model_name ?? ''}  (${urls.length} photos, ${frames.length} frames)`);
}

if (secret) {
  const dir = path.join(OUT, '_private');
  fs.mkdirSync(dir, { recursive: true });
  for (const table of ['nfc_cards', 'certificate_history']) {
    try {
      fs.writeFileSync(path.join(dir, `${table}.json`), JSON.stringify(await all(table, 'id'), null, 2));
    } catch (e) {
      failed++;
      console.warn(`  ${e.message}`);
    }
  }
} else {
  console.log('No SUPABASE_SERVICE_ROLE_KEY: cards and history were not backed up.');
}

console.log(`\n${failed ? `Finished with ${failed} problem(s)` : 'Done'}: ${certs.length} certificates, ${newPhotos} new photos in ./${OUT}`);
if (failed) process.exitCode = 1;
