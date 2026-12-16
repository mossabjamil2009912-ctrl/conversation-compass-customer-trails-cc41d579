- `export-data.mjs` is retained legacy code, not the supported Cloud full-export path; use More → Database → Manage → Settings → Export data for complete current backups. Why: historical table snapshots omit accounts and current schema/data.
- `import-data.mjs` restores `data/backup/*.json` (upsert, parents first) after importing the repo into a new project.
- `import-storage.mjs` re-uploads cloud storage files mirrored (manually, on request) in `data/storage/<bucket>/` + `manifest.json`; the daily job covers tables only since scheduled requests get cut off.

- CSV imports use the offline parser in `actes-backup.ts` with live schema metadata and insert-only preservation checks; never import this module into app code. Why: multiline semicolon exports must not inflate counts or overwrite existing rows.

- `sync-customer-bot.mjs` applies the shared quote adapter and authenticated HTTP nodes without replacing other workflow nodes; never publish an active bot update before its app endpoint. Why: n8n PUT applies active workflow changes immediately.
