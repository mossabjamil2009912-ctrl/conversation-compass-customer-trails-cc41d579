<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- ACTES keeps CRM, customer quotes, engineer services and station monitoring behind their existing server-owned access boundaries; imports use destination-generated Cloud clients and pinned TanStack versions. Why: every module must run on this project's managed infrastructure without weakening permissions.
- Preserve the imported offline/PWA wrapper as the only app-worker registrar and keep preview/iframe registration disabled. Why: installed offline support must not serve stale editor previews.

- Active catalog browsing, file selection, covers and assistant catalog metadata use `catalog-remote.server.ts` only; never merge the bundled library or run file-copy synchronization. Why: the owner requires direct use of the approved source.
- Assistant product evidence uses bounded source profile/chunk queries per question, without cross-request caches; preserve source verification notes and reject noisy OCR. Why: avoid stale evidence and unbounded Worker memory.
- Assistant quotes replay the canonical customer engine with explicit facts, live-setting classification and canonical equipment recommendations; keep bounded conversation context server-backed and finalized sessions immutable through deduplicated revisions. Why: conversational interpretation must preserve prices, eligibility and previous quote/study files.
- Assistant study files are private, quote-derived estimates; WhatsApp codes bind once to an inbound sender and delivery stays disabled until the published n8n branch is verified. Why: do not promise human review or unverified delivery.
- Portable application media lives in `public/media/` with local URL metadata; CSV restoration runs only through offline scripts after destination schema review, never at request time. Why: imports must not depend on source asset ownership or overwrite live data.
- Import setup generates internal secrets through secure platform tools and requests provider credentials last; never commit secrets or add default access passwords. Why: portability must preserve access boundaries.
