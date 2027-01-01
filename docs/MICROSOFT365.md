# Microsoft 365 page (since Pesa 2026.10.628)

`tools/ms365.js` (block MS365). Menu: Smart tools, Microsoft 365. Owners and managers only.
Pesa makes the file, email or date and sends the person to the Microsoft web app. There is no Microsoft key and no sign in inside Pesa.
- Outlook links only keep their text when the person is already signed in, so the page shows Sign in first. Microsoft does not document these links officially; the calendar file (.ics) is the fallback.
- A link cannot put a file into Word or Excel on the web. The file is downloaded, written to a chosen OneDrive folder (Chrome and Edge on a computer), or shared to the app (phones).
- Next step, not built: "Sign in with Microsoft" (Microsoft Graph). It needs an app registration in an Azure directory.
Test: `tests/specs/ms365_t.js`.
