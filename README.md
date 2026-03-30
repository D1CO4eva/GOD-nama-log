# Nama Log (GOD)

Production-oriented internal web app for Atlanta Namadwaar users to submit Nama chanting logs using:

1. dedicated audio recording page with transcription + parser review, or
2. dedicated manual entry page.

The app sends authenticated structured JSON to Google Apps Script, which writes to Google Sheets and updates cumulative Nama count per user identity.

## Tech and Engineering Alignment

This implementation intentionally follows patterns used in `GOD-Bookings-Page`:

- Vite + React + TypeScript
- env-driven runtime config (`VITE_*`)
- clear service boundaries (`auth`, `parser`, `submission`)
- defensive API handling
- devotional-friendly but clean UI language (font/color pattern aligned to GOD Bookings)

## Features Implemented

- Login page with username/password
- Create Account flow for new users (saved to `Users` sheet)
- Token-based session with TTL expiry handling
- Protected route for the main app
- Manual and audio submission as separate pages (`/log/manual` and `/log/audio`)
- Audio recording UI with start/stop/review controls
- Browser speech recognition integration (when supported)
- Robust transcript parser with confidence scoring and editable corrections
- Review-and-confirm step before final submit
- Authenticated submission with idempotency key
- Success/error states and duplicate-click prevention
- Apps Script backend implementation for:
  - register (create user)
  - login
  - token validation
  - authenticated Nama submission
  - cumulative total update for repeat user submissions

## Project Structure

```txt
src/
  app/
  config/
  features/
    auth/
    nama-log/
  lib/
  services/
  styles/
  types/
tests/
apps-script/
  Users.gs
  NamaLogs.gs
  AuthAudit.gs
```

## Environment Variables

Create `.env` from `.env.example`:

```env
VITE_APP_NAME=Nama Log
VITE_USERS_SCRIPT_URL=https://script.google.com/macros/s/<USERS_DEPLOYMENT_ID>/exec
VITE_NAMA_LOGS_SCRIPT_URL=https://script.google.com/macros/s/<NAMA_LOGS_DEPLOYMENT_ID>/exec
VITE_AUTH_AUDIT_SCRIPT_URL=https://script.google.com/macros/s/<AUTH_AUDIT_DEPLOYMENT_ID>/exec
```

Notes:

- `VITE_USERS_SCRIPT_URL` is required for login/register/token validation.
- `VITE_NAMA_LOGS_SCRIPT_URL` is required for Nama submission.
- `VITE_AUTH_AUDIT_SCRIPT_URL` is optional on frontend (audit is mainly server-to-server).
- Do not place secret keys in frontend env.
- Vite normally reads `.env` (not `.env.example`).
- This project includes a dev fallback: if `.env` is missing, it reads `VITE_*` values from `.env.example`.

## Local Development

```bash
npm install
npm run dev
```

Local app URL:

- [http://localhost:6001](http://localhost:6001)

Port note:

- Browsers block some ports (including `6000`) as unsafe. This project uses `6001` to avoid `ERR_UNSAFE_PORT`.
- Vite is configured with `strictPort: true`, so if `6001` is occupied startup will fail (instead of silently switching ports).
- In local dev, service calls are proxied through Vite to avoid browser CORS/preflight issues with Apps Script:
  - `/api/users-script`
  - `/api/nama-logs-script`
  - `/api/auth-audit-script`

Quality checks:

```bash
npm run typecheck
npm run test
npm run build
npm run check
```

## Transcription Wiring

Audio flow:

- Uses `MediaRecorder` for audio capture and playback preview.
- Uses browser speech recognition (`SpeechRecognition`/`webkitSpeechRecognition`) for transcript generation.
- If speech recognition is unsupported or fails, users can still paste/type transcript and parse it.
- Parsed values are never auto-submitted; users must review/edit before submit.

## Parsing Behavior

Parser normalizes conversational speech and attempts to extract:

- `Name`
- `State`
- `Time Chanted`
- `Nama Chanted` (numeric count)

It returns confidence per field and identifies missing/weak fields.

Examples supported:

- `"My name is Ramesh from Georgia. I chanted 108 times for 45 minutes."`
- `"Anita, Texas, 30 minutes, 216"`
- `"This is Suresh from Florida. Nama count: one hundred eight, time chanted one hour."`

## Google Apps Script Integration (Split Services)

Apps Script source is split into three independent services:

- [`apps-script/Users.gs`](./apps-script/Users.gs)
- [`apps-script/NamaLogs.gs`](./apps-script/NamaLogs.gs)
- [`apps-script/AuthAudit.gs`](./apps-script/AuthAudit.gs)

Deploy each as a separate Web App and wire URLs via frontend env + script properties.

Important:

- `Users.gs`, `NamaLogs.gs`, and `AuthAudit.gs` are intended to be deployed as three separate Apps Script projects/deployments.
- If you put all three files into one Apps Script project, `doGet`/`doPost` function names will conflict.

### Script Properties Required

`Users.gs`:

- `USERS_SPREADSHEET_ID` (required)
- `USERS_SHEET_ID` (optional numeric tab id)
- `USERS_SHEET_NAME` (optional, default `Users`)
- `TOKEN_SIGNING_SECRET` (required)
- `TOKEN_TTL_SECONDS` (optional, default `3600`)
- `USERS_INTERNAL_SERVICE_KEY` (optional; recommended if called by other services)

`NamaLogs.gs`:

- `NAMA_LOGS_SPREADSHEET_ID` (required)
- `NAMA_LOGS_SHEET_ID` (optional numeric tab id)
- `NAMA_LOGS_SHEET_NAME` (optional, default `NamaLogs`)
- `TOKEN_SIGNING_SECRET` (required; must match Users service)
- `USERS_SERVICE_URL` (recommended, so cumulative count updates after submit)
- `USERS_SERVICE_KEY` (if Users service expects internal key)
- `AUTH_AUDIT_SERVICE_URL` (optional)
- `AUTH_AUDIT_SERVICE_KEY` (optional)

`AuthAudit.gs`:

- `AUTH_AUDIT_SPREADSHEET_ID` (required)
- `AUTH_AUDIT_SHEET_ID` (optional numeric tab id)
- `AUTH_AUDIT_SHEET_NAME` (optional, default `AuthAudit`)
- `AUTH_AUDIT_SERVICE_KEY` (optional; recommended)

Temporary dev fallback:

- Both `Users.gs` and `NamaLogs.gs` currently include the same hardcoded temporary signing secret for quick local bring-up.
- Replace this with Script Property `TOKEN_SIGNING_SECRET` in both deployments before production.

### Spreadsheet Tabs and Columns

`Users` sheet columns:

1. `user_key_hash`
2. `username`
3. `password_plain`
4. `password_hash`
5. `created_at`
6. `last_login_at`
7. `last_submission_at`
8. `cumulative_nama_count`
9. `last_token_expiry_ms`

`NamaLogs` sheet columns:

1. `log_id`
2. `idempotency_key`
3. `user_key_hash`
4. `username`
5. `name`
6. `state`
7. `time_chanted`
8. `nama_chanted`
9. `nama_count_delta`
10. `input_mode`
11. `transcript_raw`
12. `parser_overall_confidence`
13. `parser_weak_fields`
14. `parser_missing_fields`
15. `submitted_at`

Optional `AuthAudit` sheet is created automatically.

### Backend Identity Strategy (Chosen)

User identity key:

- `user_key_hash = SHA256(lower(username) + ":" + password)`

Repeat submission logic:

- locate same `user_key_hash`
- increment `cumulative_nama_count` by `nama_count_delta`

### API Contract

`Users.gs` (`POST /exec`)

1) Register (create user):

```json
{
  "action": "register",
  "username": "ramesh",
  "password": "secret123"
}
```

2) Login (existing user only):

```json
{
  "action": "login",
  "username": "ramesh",
  "password": "secret"
}
```

If username does not exist, login returns: `User not found. Please create an account first.`

Example response:

```json
{
  "success": true,
  "token": "eyJ...signature",
  "ttlSeconds": 3600,
  "expiresAtEpochMs": 1770000000000,
  "user": {
    "username": "ramesh",
    "userKeyHash": "a4db..."
  }
}
```

3) Validate token:

```json
{
  "action": "validateToken",
  "token": "eyJ...signature"
}
```

`NamaLogs.gs` (`POST /exec`)

4) Submit Nama log:

```json
{
  "action": "submitNamaLog",
  "token": "eyJ...signature",
  "idempotencyKey": "uuid-value",
  "log": {
    "mode": "audio",
    "fields": {
      "name": "Ramesh",
      "state": "GA",
      "timeChanted": "45 minutes",
      "namaChanted": 108,
      "namaCountDelta": 108
    },
    "transcriptRaw": "my name is ramesh ...",
    "parserSummary": {
      "overallConfidence": 0.84,
      "weakFields": ["namaChanted"],
      "missingFields": []
    }
  }
}
```

Example submit response:

```json
{
  "success": true,
  "message": "Nama log submitted successfully.",
  "result": {
    "createdLog": true,
    "updatedUserTotal": 320,
    "userKeyHash": "a4db..."
  }
}
```

## Deployment Notes

- Frontend can be deployed as static assets (Vite build output in `dist/`).
- Apps Script must be deployed as Web App with appropriate access for your internal workflow.
- For browser/mobile clients, deploy each Apps Script with:
  - `Execute as`: `Me`
  - `Who has access`: `Anyone with the link` (or your workspace users if all clients are authenticated in-domain)
- If direct browser calls to Apps Script hit CORS constraints in your environment, place a minimal proxy/API gateway in front and keep the same request/response contract.

## Security Notes and Known Risks

Required-by-request behavior in this v1:

- `password_plain` is stored in spreadsheet.

This is a serious security risk. It is implemented only to match the explicit requirement.

Additional limitations:

- Apps Script-only auth/token model has limited observability/revocation controls compared to a dedicated auth service.
- Browser speech recognition quality varies by browser/device/network.
- Identity based on `username+password` hash creates a new identity if password changes.
- `namaChanted` is now expected as an explicit positive integer count.

## Recommended V2 Hardening Roadmap

1. Replace plaintext password storage with salted hash only.
2. Move auth/token issuance to a dedicated backend service (Cloud Run/Node) with refresh/revocation controls.
3. Introduce stable immutable `user_id` separate from credential material.
4. Add structured audit analytics + admin reporting dashboard.
5. Add role-based access (admin reviewer, standard submitter).
6. Add mobile client sharing same contract (`React Native`/`Expo`) with extracted shared domain module.
