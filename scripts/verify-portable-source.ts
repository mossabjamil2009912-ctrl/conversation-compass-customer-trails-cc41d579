// Offline integrity checks; never import this file into app code.
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const media = JSON.parse(readFileSync('docs/portable-media.json', 'utf8')) as { path: string; size: number }[];
for (const entry of media) {
  if (!entry.path.startsWith('public/media/') || statSync(entry.path).size !== entry.size)
    throw new Error(`Missing/changed media: ${entry.path}`);
}
function pointers(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(folder, entry.name);
    return entry.isDirectory() ? pointers(path) : entry.name.endsWith('.asset.json') ? [path] : [];
  });
}
if (pointers('src/assets').length || pointers('public').length) throw new Error('Source-owned media pointers remain');
const folder = 'docs/data/latest';
const manifest = JSON.parse(readFileSync(`${folder}/manifest.json`, 'utf8')) as { tables: { file: string; sha256: string; rows: number }[] };
for (const table of manifest.tables) {
  const hash = createHash('sha256').update(readFileSync(`${folder}/${table.file}`)).digest('hex');
  if (hash !== table.sha256) throw new Error(`Changed CSV: ${table.file}`);
}
console.log(`Verified ${media.length} local media files and ${manifest.tables.length} CSV files (${manifest.tables.reduce((n, t) => n + t.rows, 0)} rows).`);
console.log('Accounts/private storage/provider credentials are separate; no claim of full backend recovery.');
