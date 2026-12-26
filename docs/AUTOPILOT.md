# Autopilot (2026.10.554)

Source: `tools/autopilot.js` (embedded in app.js as AUTOPILOT). Test: `tests/specs/autopilot_t.js`.

- Settings: `State.settings.autopilot = { on:{exp,sup,rec,inv,po}, max, dev, since }`. All off by default; only the owner can change it.
- Runs before the assistant's other jobs (`agentTick`: about 30 seconds after opening, when back online, then every half hour) on the chosen device only, and only when sync is off or in step.
- Every job has a note `ap-<job>-<record>-<period>` in `agentNotes`; a job with a note is never done again. Expenses, supplier bills and draft orders use that same id for the record.
- Waits for the owner: amounts above `max` (default N$5,000), cash drawer expenses, bills with VAT, customers not saved or over their credit limit, monthly invoices more than 7 days late, credit invoices issued before the switch.
- Never sends, pays, deletes or changes prices. Taking a job back uses the normal removal approval.
- `apSpot`: an expense recorded once in each of the last three months, within 10 percent, is offered as a monthly repeat.
