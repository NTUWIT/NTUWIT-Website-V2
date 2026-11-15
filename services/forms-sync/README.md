# forms-sync

Keeps a copy of the membership form's response workbook (in ntuwit@e.ntu.edu.sg's OneDrive) and serves the sign-ups as JSON. It polls Microsoft Graph and only downloads the sheet when the file has changed. A Power Automate flow can also make it pull straight away.

It has no dependencies and needs Node 23.6 or newer.

## Setup

1. **Register an app** in the Entra portal: <https://entra.microsoft.com> → App registrations → New registration.
   - Supported accounts: *Accounts in any organizational directory*. Choose this if you register it outside NTU's tenant.
   - Under Authentication, set **Allow public client flows** to Yes.
   - Under API permissions, add the Microsoft Graph delegated permissions `User.Read` and `Files.Read`. Both are user-consentable.
   - Copy the **Application (client) ID**.
2. **Find the workbook**: open the form → Responses → *Open results in Excel*. The file sits in ntuwit's OneDrive. Its path from the OneDrive root (for example `/WIT Membership Form.xlsx`) goes in `WORKBOOK_PATH`.
3. **Configure** the service:
   ```sh
   cp .env.example .env
   # fill in CLIENT_ID, WORKBOOK_PATH and API_TOKEN (openssl rand -hex 32)
   ```
4. **Sign in once** as ntuwit@e.ntu.edu.sg:
   ```sh
   npm run login
   ```
   This prints a code to enter at microsoft.com/devicelogin.
5. **Run** the service:
   ```sh
   npm start
   ```

If NTU's tenant blocks user consent, sign-in shows "Need admin approval". In that case NTU IT has to approve the app, or you can use the Power Automate-only route below.

## API

| Request | Response |
|---|---|
| `GET /health` | `{ ok, syncedAt }`, with no auth |
| `GET /responses?since=<ID>` | Rows after that response ID, or all rows if `since` is left out. Rows are keyed by the sheet's column headers. |
| `POST /refresh` | Pulls now and returns `{ fresh }`, the number of new sign-ups |

Every route except `/health` needs `Authorization: Bearer $API_TOKEN`.

## Instant updates with Power Automate (optional)

Polling every `POLL_SECONDS` (60 by default) is enough on its own. For a pull the moment someone submits:

1. Trigger: **Microsoft Forms**, *When a new response is submitted*, on the membership form.
2. Action: **HTTP**, `POST https://<host>/refresh`, with the header `Authorization: Bearer <API_TOKEN>`.

The HTTP action is a premium connector. Without a premium licence, keep polling.

## Data and privacy

`data/` holds the refresh token and every response, including names and emails. Both are written with mode 600 and are gitignored. Logs record only response IDs. The service listens on 127.0.0.1 by default; put it behind Caddy (like `infra/`) with HTTPS before exposing it.

Check the diff logic with `npm run check`.
