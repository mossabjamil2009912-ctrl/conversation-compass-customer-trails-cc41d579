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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Quote-user RPCs carry the server-sealed session through a same-origin, memory-only header transport; never expose an admin session token. Why: embedded browsers may block cookies while quote ownership must remain enforced.
- Embedded or sw-bypassed pages neither restore nor persist app query snapshots, and delete only app snapshot keys. Why: stale fallback data must not conceal failed live reads or erase queued messages.
- Every dismissible UI layer (modal, drawer, sub-tab, or multi-step wizard past step 0) registers with `useBackLayer` from `src/lib/use-back-layer.ts`. Why: mobile hardware/gesture Back must step back inside the app and only exit from the root screen.
- Private engineer-add page `/acts/add` (`acts_.add.tsx`, `acts-adder.functions.ts`) is guarded by `ENGINEER_ADDER_CODE`, separate from `DASHBOARD_PASSWORD`; it only inserts pending engineers (`added_via='adder'`) and edits those rows. Why: owner wants a shareable link with add-only rights.
- Typed-in extra locations/services/specialties persist in server-only `acts_options`; built-in lists live in `acts-data.ts` (`SERVICE_GROUPS`, `SPECIALTIES`). Why: new options must reappear for the next engineer.
- Public engineer self-registration `/acts/join` (`JoinEngineers` in `EngineerForm.tsx`, `joinLoad`/`joinSave`): phone-only entry, no code; rows get `added_via='self'`, always pending, and can only be edited by the same phone while pending. Why: owner wants engineers to register themselves without a code.
- Initialize self-registration forms from the completed live read before persisting drafts; only merge drafts with the same saved row ID and reload the ID after saving. Why: blank drafts must not mask existing data or turn edits into duplicate registrations.
- User-mode result windows (quote, PVsyst, feasibility, SLD, «ملف المنظومة») end with only `FileActions` (تحميل / مشاركة) sharing the PDF file itself via `file-share.ts`; PDFs are prepared before the tap so the share sheet keeps user activation. Quote and feasibility HTML → vector PDF via `dom-pdf.ts` (browser layout redrawn as real text/shapes with static Cairo TTFs `public/fonts/pdf-cairo-*.ttf`, never screenshots); system file merges parts with pdf-lib, SLD always light + portrait there. Why: owner wants file sharing, not links or print dialogs.
- HV systems with 2+ inverters offer an optional «بند لوحة AC Protection Grid» extra (next to grounding/lightning/mounts, `extra-bundles.ts`), never auto-added; the `grid_panels` item is picked by `pickGridPanel` (branches ≥ inverter count, main/branch MCCB ≥ `acBreakerAmps`); `Formulas.gridPanel` hides the option. Why: owner wants the panel optional like other extras.
- Study SMS builds its link on the fixed acte.lovable.app redirector (forwards /s/<code> to this app) from a validated file code in the server-only link helper; never use a caller-supplied origin or signed storage URL, and reject bodies over one Arabic segment. Why: one-segment messages without changing the app address.
- Customer link `/customer` (`customer-link.*`): quote-only session (`customer: true`, no team check); visibility is a server-saved list of hidden label ids in `app_settings.customer_visibility`, applied by `CustomerVisLayer` only there; editing lives in the CRM administrator section and is server-guarded by the dashboard password; bot links come from `/api/public/customer-link` (HMAC phone token). Why: owner controls what customers see without code changes.

- CRM sections share administrator authentication and only organize navigation; stored section selection is never an authorization boundary. Why: all three departments intentionally use the same password.
- Share CustomerExperience between the public customer route and CRM previews, but only public entry creates a customer session. Why: previews must not replace the administrator session.

- CRM engineers portal uses ActsAdmin for approved profiles and pending registration requests; public /acts remains separate. Why: the staff portal manages engineers without exposing customer service workflows.
- Import source application files without replacing generated Cloud clients, migration history or pinned TanStack runtime versions. Why: imported code must use this project's managed infrastructure.
- Transfer source-scoped media pointers with lovable-assets and rewrite their references; keep private storage backups outside public paths. Why: foreign pointers do not resolve here and private attachments must not become public.
- Customer hidden-page advancement selects enabled non-hidden choices and clears reused-container hiding; never select navigation controls. Why: configured defaults must preserve wizard progress and Back.
- QuoteBuilder normalizes wizard grounding through withWizardGrounding for displayed, saved and generated lines; administrator manual quotes retain their toggle. Why: both customer and team paths require grounding without duplicate charges.
- Commercial wizard asks night usage before voltage and resolves HV above Formulas.lvMaxNightKwh using total night energy; mirror in the n8n sizing flow and Back. Why: voltage eligibility must use the completed night answer, not hourly load or a default percentage.
- Assistant file intent excludes specifications-only questions; explicit datasheet titles override legacy library classifications. Why: catalog requests must return files while specification requests reach the textual answer path.
- Product specification requests use the live active catalog_items specs through findProductSpecifications before AI; match catalog brand aliases against keywords as well as titles. Why: written item specs must remain exact and alternate product names must not hide existing files.
- Keep the customer header below the z-50 modal layer. Why: quote and study close controls must receive taps on mobile.

- Customer quotes and the bot quote branch use `customer-quote-engine.ts`; only their renderers differ. Why: steps, labels, hidden defaults and calculations must update from one source.
- Keep quote calculations in `quote-calculations.ts`, re-exported by QuoteBuilder for existing consumers. Why: the shared server engine must never import the React editor.
- n8n uses an encrypted Header Auth credential in Customer Step API and per-phone CQ1 state; regenerate adapters with `scripts/sync-customer-bot.mjs`. Why: no secret or stale conversation state belongs in Code or static caches.
- Signed customer continuations bind answers to the verified customer phone and expire; replay current rules on entry. Why: bot reports reuse the same quote without replacing an administrator session.
- Customer result study labels and eligibility share `customer-result-actions.ts` / `report-spec.ts` with UserReports and the bot. Why: result menus must not invent buttons absent from the customer page.
- Keep pre-deployment n8n backups in `n8n/backups` with embedded tokens redacted and conversation state excluded; build live updates from a fresh export. Why: rollback must preserve services without exposing secrets or customer data.
- WhatsApp writing forms are presentation-only and use the live quote fields; bind replies to the per-phone CQ1 token and expiry, and activate only with a published Flow ID. Why: forms must not create independent quote rules or let stale submissions advance another step.

- On import or account migration, read `docs/IMPORT-START-HERE.md` and `docs/SETUP-REQUIREMENTS.json`, request missing secrets through secure cards and reconnect services with user consent; never promise automatic authorization or a current full export from historical snapshots. Why: source archives do not transfer service credentials or account permissions.
- Clean source exports retain media pointers and test fixtures, keep reviewed schema SQL separate from generated migration history, and exclude customer data archives and secrets. Why: a lean import must preserve dependencies without claiming standalone media or automatic restoration.
