# Customer writing forms

`customer-input-flow.json` is a Meta Flow JSON 7.3 definition generated with
`bun scripts/build-customer-flow.mjs`. It is a presentation-only form, not a second quote wizard.
The shared engine supplies current field labels, optional flags and values. Submitted numbers
still pass through the engine's existing range checks and voltage rules.

## Activation

1. Create a new Flow in the same WhatsApp Business account as the existing n8n bot.
2. Upload `customer-input-flow.json` in the Flow JSON editor. Resolve any Meta validation
   errors and preview all nine screens. This file has not yet been validated by Meta.
3. Publish the Flow and record the real numeric Flow ID. Publication is a separate Meta step.
4. Set n8n variable `ACTES_CUSTOMER_FLOW_ID` to that published ID. Without the ID the
   adapter preserves ordinary text prompts. No token or credential goes in this variable.
5. Retrieve a fresh live workflow, keep a sanitized pre-change backup, run
   `bun scripts/sync-customer-bot.mjs <live-file>` and apply it only after reviewing the diff.
   The script updates Parse Message, Prepare Customer Step and State Machine, preserving
   existing credentials and other services. n8n PUT on an active workflow takes effect immediately.
6. Test from an authorized phone: single consumption value, periods, manual system fields,
   medical fields, customer name, Back and stale submissions. Confirm actual WhatsApp delivery.

## Submission handling

`Parse Message` preserves `interactive.nfm_reply.response_json`. The prepare node binds the
Flow token to that customer's CQ1 session and expiry, then serializes fields in their original
order for the existing API. Different-phone, stale, malformed and expired submissions do not
advance the wizard. The current prompt is shown again. Each new input prompt replaces the
previous token, so reopening an old form cannot silently answer a later question.

Forms are used only for writing, not choice buttons. Ordinary text entry and `00` Back remain
available. A form is opened by the customer tapping «إدخال البيانات»; it cannot be forced open
automatically. No new callback destination or WhatsApp provider connection is needed: the
existing n8n receiver handles the completed form in the same conversation.