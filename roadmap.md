# ACTES import roadmap

## Completed
- [x] Imported the application source, documentation, workflows and 1,082 media pointer files without replacing destination-owned Cloud/auth files.
- [x] Preserved the destination dependency manifest and lockfile; installed imported dependencies while keeping pinned TanStack versions.
- [x] Applied all nine reviewed schema stages and regenerated destination database types.
- [x] Rebound media references to the current project and restored the ACTES favicon.
- [x] Created private `crm-attachments`, `catalogs` and `study-files` storage buckets.
- [x] Stored access/provider secrets encrypted and generated the two session secrets locally without exposing their values.
- [x] Imported 29 CSV files representing 28 unique tables and 7,718 source rows through migrations 0009–0030, using insert-only batches and conflict checks.
- [x] Preserved the current telemetry request/poll state and existing records; imported reading IDs were offset by 1,000,000 and readings were deduplicated by station and timestamp.
- [x] Merged the 29 station rows created by live monitoring verification into their historical counterparts. Final verification: 46 stations, 88 daily rows and no duplicate station groups; readings were 3,551 at merge and 3,569 at final verification as new live readings arrived.
- [x] Verified imported UI data: 442 catalog cards (the 64 imported catalog IDs match the bundled library), 3 approved engineers plus one registration request, and 77 sales customers; two active support customers and two deleted customers account for the full 81.
- [x] Verified 878 tests in 142 files, then reran the six navigation/PWA tests after the final code changes; latest builds report build OK.
- [x] Browser-tested admin login and engineer CRUD with no temporary test records left behind.
- [x] Restored `/acts/join` to the imported registration form and kept offline registration disabled in preview/iframe contexts.
- [x] Relinked GitHub and n8n in the current workspace without changing the active workflow.

## Waiting on source material or explicit cutover
- [ ] Import old private storage objects after the user supplies their files and manifest; the new buckets remain empty and 56 old signed storage links were retained without claiming their files work.
- [ ] Restore `crm-attachments/desktop/ACTES-CRM.exe` if required; the Windows executable was not included in either ZIP.
- [ ] Recreate scheduled jobs after obtaining their timings; handlers exist but the archives contain no schedule definitions.
- [ ] Publish and verify the new public endpoints, update the preview origin where required, then perform any bot callback cutover; the active n8n workflow remains unchanged.

## Preserved source-data conditions and user decisions
- Five reading rows and two daily rows whose stations were already absent from the export remain unchanged; no stations were invented for them.
- Firebase re-linking and WhatsApp linking were declined by the user in the current workspace; neither is linked and no incoming-message destination was changed.

## Current catalog request
- [x] Use the approved catalog site directly for browsing and file links, with no file copying.
- [x] Remove other-source catalog records and exclude the bundled library from active catalog paths.
- [x] Verify source-only results and document any missing access to page text.

- [x] Connected the read-only profile/page export to the assistant, without copying files or changing quote calculations; 19 focused tests passed and the live assistant returned Solis 50 MPPT 150–850 V and battery 150–800 V in a follow-up.
- Source-only verification: 418 live cards (65 catalogs + 353 documents); a source PDF rendered successfully, direct download/view links verified, seven source-rule tests plus eight picker tests passed. Deleted three unmatched catalog rows and their five chunks; 61 matching historical rows retained but not used for browsing.

## Assistant customer-flow request
- [x] Connect conversational answers to the shared customer engine without changing its steps or eligibility.
- [x] Generate the actual quote PDF when inputs are complete.
- [x] Persist study request codes and provide the official WhatsApp handoff to 785588400.
- [ ] Apply the prepared study branch to the existing n8n bot, verify an actual five-minute send with an owner-approved test recipient, then enable `assistant_study_whatsapp_enabled`. The published endpoint is available; the active workflow remains unchanged and no automatic-send promise is shown meanwhile.
- [x] Test the shared flow, missing inputs, HV eligibility, PDF, and study handoff.

- Verified: 40 focused tests passed. Browser flow used current hidden customer steps, requested peak load, offered extras, downloaded the real quote PDF, generated/uploaded/downloaded the merged study PDF, and provided a code-prefilled WhatsApp link to 785588400. Multi-input extraction also exercised against live settings. Studies explicitly identify Sanaa reference data and automated estimates, not human field review.
- After the workspace move, GitHub and n8n were relinked and verified again; the bot remains active with its existing 69 nodes, unchanged.
- Latest n8n execution confirms the receiving number is 967785588400. Final browser verification after the workspace move downloaded a 2-page quote and 13-page study with selectable text; newest build reports build OK. Actual WhatsApp sending remains untested and disabled until the endpoint is published and the prepared branch applied.

## Contextual assistant plan
- [x] Infer bill/residential and energy-or-diesel/commercial using live settings, understand numbers and retain missing inputs.
- [x] Persist bounded conversation context, route follow-ups, preserve product questions, and select suitable equipment automatically.
- [x] Reissue corrected quote PDFs without changing previous quotes/studies; retain early study requests.
- [x] Exercise rule tests and actual browser conversations, PDF downloads and corrections.
- [x] Verify published WhatsApp endpoint and n8n prerequisites; keep delivery disabled until actual receipt is tested.
- [ ] Apply/verify the study branch and actual five-minute WhatsApp receipt after the owner supplies an owned test recipient; delivery stays disabled while waiting.

- Current verification: 60 focused tests passed. Actual browser checks covered bill→night→PDF, corrected bill/new quote, repeated PDF/same quote, product specification/manual follow-up, small-system 13-page study, commercial 300 monthly kWh, 100 daily kWh with HV skip, peak load, automatic equipment choice, extras consent and early study request fulfillment.
- Published study endpoint authenticated probe returned a missing-code response; the active n8n v35 workflow has 69 nodes and no assistant-study branch. Prepared its branch in temporary storage only. GitHub and n8n were relinked and verified after the latest workspace move.
- Mobile browser verification: one message containing bill + day/night ratio produced the PDF immediately; actual download and opening/closing the in-chat PDF viewer passed on a 390px phone viewport.
- Full project test suite passed: 914 tests across 148 files; latest app check reports build OK.

## Portable GitHub source
- [ ] Materialize application logos, fonts and UI media as source-controlled files; preserve the approved remote product library.
- [ ] Add repeatable offline import verification and secure last-stage setup instructions.
- [ ] Prevent imported frontend settings from redirecting a new deployment to the source.
- [ ] Verify tests/browser and commit changes for GitHub sync.
- [ ] Restore the complete latest data/accounts after the owner supplies the official Cloud export; private storage files require a separate export.
