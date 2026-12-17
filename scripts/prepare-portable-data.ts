// Offline-only preparation. Never import this file into the application.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { parseCsv, prepareMerge, type CsvColumn } from './actes-backup';

const folder = resolve('docs/data/latest');
const schemaPath = process.argv[2];
const outputPath = process.argv[3];
if (!schemaPath || !outputPath) throw new Error('Usage: bun scripts/prepare-portable-data.ts <verified-destination-schema.json> <output.sql>');
const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as Record<string, Record<string, CsvColumn>>;
const manifest = JSON.parse(readFileSync(resolve(folder, 'manifest.json'), 'utf8')) as { tables: { table: string; file: string; rows: number; sha256: string }[] };
const media = JSON.parse(readFileSync('docs/portable-media.json', 'utf8')) as { path: string }[];
const assetMap: Record<string, string> = {};
const tables = manifest.tables.map((entry) => {
  const bytes = readFileSync(resolve(folder, entry.file));
  if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error(`Changed snapshot: ${entry.table}`);
  const columns = schema[entry.table];
  if (!columns) throw new Error(`Destination table missing: ${entry.table}`);
  const text = bytes.toString('utf8');
  for (const match of text.matchAll(/\/__l5e\/assets-v1\/[\w-]+\/([^\s";\\]+)/g)) {
    const local = media.find((m) => m.path === `public/media/${match[1]}`);
    if (local) assetMap[match[0]] = local.path.replace(/^public/, '');
  }
  const parsed = parseCsv(entry.table, text, columns);
  if (parsed.rows.length !== entry.rows) throw new Error(`Count mismatch: ${entry.table}`);
  // A new site must not inherit a redirect to the old deployment.
  if (entry.table === 'app_settings') {
    const key = parsed.columns.indexOf('key');
    const value = parsed.columns.indexOf('text_value');
    for (const row of parsed.rows) if (row[key] === 'frontend_url' && value >= 0) row[value] = null;
  }
  return parsed;
});
const prepared = prepareMerge(tables, assetMap);
writeFileSync(outputPath, prepared.sql);
console.log(`Prepared ${tables.length} tables; insert-only SQL. Review and apply with destination tools, never as a public request.`);
