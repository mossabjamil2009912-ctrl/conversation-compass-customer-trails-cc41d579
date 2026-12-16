# ACTES import roadmap

## Completed
- [x] Imported the application source, documentation, workflows and 1,082 media pointer files without replacing destination-owned Cloud/auth files.
- [x] Preserved the destination dependency manifest and lockfile; installed the imported runtime and development dependencies while keeping the pinned TanStack versions.
- [x] Applied all nine reviewed schema stages through managed migrations and regenerated destination database types.
- [x] Rebound media references to the current project and restored the ACTES favicon.
- [x] Created private `crm-attachments`, `catalogs` and `study-files` storage buckets.
- [x] Stored the requested access and provider secrets encrypted; generated the two session secrets locally.
- [x] Linked and verified GitHub, n8n and Firebase Cloud Messaging; preserved gateway-backed calls.
- [x] Verified 878 tests in 142 files, then reran the six navigation/PWA tests after the final changes.
- [x] Browser-tested admin login plus engineer create, read, update and delete, with no temporary records left behind.
- [x] Waited for and visually verified the customer, catalogs, NOC and engineer self-registration screens with no browser errors.
- [x] Restored `/acts/join` to the imported registration form and kept offline registration disabled in preview/iframe contexts.

## Waiting on source material or explicit cutover
- [ ] Import source database rows after the user uploads the old project's CSV/backup export; none were present in the ZIP.
- [ ] Import old private storage objects after the user supplies their files and manifest; the new buckets are intentionally empty.
- [ ] Restore `crm-attachments/desktop/ACTES-CRM.exe` if the Windows executable is required; it was not included in the ZIP.
- [ ] Recreate scheduled jobs after obtaining their timings; the archive contains the handlers but no schedule definitions, and the destination currently has none.
- [ ] Publish and verify the new public endpoints before any bot callback cutover; the active n8n workflow remains unchanged.
- [ ] WhatsApp connector was declined by the user and was not linked; no incoming-message destination was changed.
