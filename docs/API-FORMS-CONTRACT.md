# KAOS Wiki Forms API Contract

Backend owner: Codex. UI/Admin consumer: OpenCode. Version: `v1`.

## Persistence and privacy boundary

- Production writes require Neon through server-only `DATABASE_URL` (pooled URI recommended on Vercel).
- Contact, feedback, bug reports, corrections and partnerships are private inboxes. No public GET endpoint exposes them.
- Only `community` submissions can be publicly listed, and only with `status=approved`.
- E-mail is AES-256-GCM encrypted at rest, separately HMAC-hashed for matching, and masked for normal Admin lists.
- Raw IP addresses are never stored; only keyed hashes are persisted.
- Community media uses a private Vercel Blob store. The API must never rely on `uploads/community/` in Vercel or expose a raw Blob URL.

## Public endpoints

### Capability probe

`GET /api/v1/public/forms/capabilities`

Returns `persistence: neon|unavailable`, `mediaStorage: vercel-blob|unavailable`, supported types, and limits. It never returns credentials.

### Submit a form

`POST /api/v1/public/forms/:type`

Types: `contact`, `feedback`, `bug_report`, `content_correction`, `partnership`, `community`.

Headers:

- `Content-Type: application/json`
- `Idempotency-Key: <16-128 safe characters>` (required by the UI for duplicate prevention)

Common payload:

```json
{
  "subject": "Required, 1-160 characters",
  "message": "Required, 1-10000 characters",
  "name": "Optional, max 100",
  "email": "Optional valid email; required for partnership",
  "locale": "pt-BR | en | es | ru",
  "sourceUrl": "Optional HTTP(S) URL",
  "formStartedAt": 1797750000000,
  "website": ""
}
```

`website` is the honeypot and must remain empty. `formStartedAt` is the timestamp captured when the form opens.

Type-specific fields:

| Type | Fields |
|---|---|
| `feedback` | `category` (max 40) |
| `bug_report` | `severity: low\|medium\|high\|critical`, `reproductionSteps`, `expectedBehavior`, `actualBehavior` |
| `content_correction` | `entityRef` required, `proposedValue`, `evidenceUrl` HTTP(S) |
| `partnership` | `organization` and `email` required, `websiteUrl` HTTP(S) |
| `community` | `kind: photo\|screenshot\|video\|tutorial\|gallery`, `entityRef`, optional `mediaBase64`, `mediaMime` |

Success (`201`):

```json
{
  "ok": true,
  "id": "uuid",
  "type": "feedback",
  "status": "new",
  "createdAt": "ISO-8601",
  "message": "Solicitação recebida."
}
```

Community success always starts as `pending`. A repeated idempotency key returns the original result with `duplicate: true`.

Errors:

- `400`: malformed JSON, spam trap, invalid media, or configured-storage failure.
- `413`: payload too large.
- `422`: field validation.
- `429`: persistent per-IP-hash/type rate limit; honor `Retry-After`.
- `503`: Neon unavailable or invalid server configuration. The UI must not show success.

### Backward compatibility

`POST /api/v1/public/contributions` remains supported. Legacy kinds `contact`, `feedback`, `suggestion`, `bug`, `bug_report`, `correction`, and `partnership` are routed into their private tables. Other allowed community kinds enter moderation.

`GET /api/v1/public/contributions` returns approved community records only. Institutional submissions can never appear here.

Approved records with media expose `media_path=/api/v1/public/forms/media/:id`. That proxy returns private Blob content only while the contribution is approved and not archived. Pending/rejected media returns `404`; Admin preview uses `GET /api/admin/forms/community/:id/media` with `forms:read`.

## Admin endpoints

All routes require the existing verified Admin session and backend RBAC. The public Vercel host rejects `/api/admin/*`.

| Endpoint | Permission | Purpose |
|---|---|---|
| `GET /api/admin/forms?type=&status=&limit=&offset=` | `forms:read` | List one inbox |
| `GET /api/admin/forms/metrics` | `dashboard:read` | Real counts grouped by type/status |
| `PATCH /api/admin/forms/:type/:id` | `forms:manage` | Change status, assign owner, archive |
| `POST /api/admin/forms/:type/:id/respond` | `forms:respond` | Queue response only if provider configured |
| `GET ...?includePii=true` | superadmin or `forms:pii` | Decrypt e-mail for authorized workflow |

Patch payload:

```json
{ "status": "triaged", "assigneeId": "admin-user-id" }
```

Institutional states: `new`, `triaged`, `in_progress`, `waiting_user`, `resolved`, `archived`, `spam`.

Community states: `pending`, `approved`, `rejected`, `archived`, `spam`.

Response payload:

```json
{ "subject": "Resposta KAOS Wiki", "body": "..." }
```

The endpoint returns `202 queued` only when `KAOS_FORMS_RESPONSE_PROVIDER` is configured. It returns `409` when the request has no response address or no delivery channel. A separate provider worker must deliver the outbox; the API does not simulate delivery.

## Frontend acceptance criteria

- Generate one idempotency key per user submission attempt and retain it across retries.
- Disable the submit action while the request is pending.
- Show success only for an actual `2xx` response with `ok=true`.
- Preserve the user's values after server/network failure.
- Translate labels, validation and server error mapping in PT/EN/ES/RU.
- Never put Neon, Blob, encryption or response-provider secrets in `VITE_*`, browser storage, Git, logs or Obsidian.

## Controlled setup and migration

Generate secrets locally without printing them into tracked files:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Store the two independently generated values only in `.env.local` or protected Vercel variables.

1. Create a disposable Neon branch.
2. Set `DATABASE_URL`, `KAOS_FORMS_PII_KEY`, `KAOS_FORMS_HASH_KEY` in the controlled shell.
3. Set `KAOS_ALLOW_NEON_MIGRATIONS=true`, then run `npm run forms:migrate:neon -- --execute`.
4. Run backend/API tests against that branch.
5. Dry-run local inventory: `npm run forms:migrate:sqlite`.
6. Only after owner authorization, set `KAOS_ALLOW_REAL_DATA_MIGRATION=true` and run `npm run forms:migrate:sqlite -- --execute --backup-dir=<safe external backup dir>`.
7. Validate source/target counts, statuses, approved public visibility and private non-disclosure before any production cutover.

Neither migration command runs without explicit safety flags. The SQLite migration creates and validates a timestamped backup before sending any record.
