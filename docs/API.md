# CreatorCollab API Guide

All routes use the `/api/v1` prefix. Protected routes require
`Authorization: Bearer <JWT>`.

## AI profile enhancement

These endpoints operate only on the authenticated user's profile and portfolio.
The default mode is `suggest`; suggestions do not change profile values until
the user accepts them. `auto_apply` requires explicit opt-in and only applies
validated suggestions for thin or empty fields. Originals are retained for
undo. `off` disables enhancement.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/ai/enhance` | Prepare enhancements for the current user's thin profile |
| `GET` | `/ai/suggestions?status=pending` | List the current user's suggestions |
| `PATCH` | `/ai/suggestions/:id` | Accept, dismiss, or revert a suggestion |
| `POST` | `/ai/suggestions/accept-all` | Apply all pending suggestions, or IDs in `{ "suggestionIds": ["..."] }` |
| `PATCH` | `/users/me/ai-settings` | Set `{ "aiEnhanceMode": "suggest" \| "auto_apply" \| "off" }` |

`PATCH /ai/suggestions/:id` accepts `{ "action": "accept" }`,
`{ "action": "dismiss" }`, or `{ "action": "revert" }`. A changed or recently
edited field is not overwritten. Validation failures remain visible as pending
suggestions but cannot be applied.

The provider receives the user's own profile and portfolio text and verified
platform facts. It does not receive email, password data, other users' data,
private project content, chat, task contents, or work costs. AI provider
configuration is optional; the application remains usable when AI is disabled
or unavailable. `AI_AUTO_DAILY_LIMIT` sets the daily per-user generation cap
(default `5`).

## Work cost (Budget)

The Budget endpoints record only agreed work costs and do not transfer money:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/projects/:id/budget` | View permitted agreements and totals |
| `PUT` | `/projects/:id/budget/:memberId/range` | Set a member's role and price range (owner) |
| `POST` | `/projects/:id/budget/:memberId/offer` | Submit an offer (that member) |
| `PATCH` | `/projects/:id/budget/:memberId/decision` | Agree to or decline an offer (owner) |

## Creator profiles and work samples

`PATCH /users/me` accepts a `taskCharges` array. Each entry has a trimmed
`taskName` (maximum 60 characters), non-negative numeric `minCharge` and
`maxCharge` (`minCharge <= maxCharge`), a three-letter `currency` (defaults to
`INR`), and a `unit` of `per task`, `per hour`, or `per project`. Duplicate task
names are rejected case-insensitively. Older single `charge` entries continue to
load as equal minimum and maximum rates. These are displayed rates only; the API
does not process payments.

`GET /users` supports the existing `q` and `skills` filters plus:

| Query parameter | Behavior |
|---|---|
| `experience=beginner,intermediate` | Match one or more experience levels (`beginner`, `intermediate`, `advanced`). `experienceLevel` remains supported for compatibility. |
| `minCharge` / `maxCharge` | Match users whose rate range for at least one task overlaps the inclusive search range. Either bound may be omitted. |
| `task=Video%20Editing` | Restrict the charge range to that task name; task matching is case-insensitive. |
| `openToWork=true` | Filter on availability. |
| `page` / `limit` | Positive pagination values; `limit` is capped at 100. |

Task and charge criteria are combined in one array-element match, so the task
and rate range must belong to the same entry. Filters combine with search, skills,
and availability.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/users/me/samples` | List all work samples owned by the authenticated user |
| `POST` | `/users/me/samples?type=video` | Upload a sample or add an external link (`title`, `description`, `taskType`/`workType`, `sampleType`, `toolsUsed`, `isPublic`; `file` or `url`) |
| `PATCH` | `/users/me/samples/:sampleId` | Update the sample title, description, work type, and/or tools used (owner only) |
| `DELETE` | `/users/me/samples/:sampleId` | Delete the sample and its stored file (owner only) |
| `GET` | `/users/:id/samples` | List public samples for a public creator; `:id` may be a user ID or username |

Uploaded sample types are `video`, `document` (PDF or DOCX), and `image` (JPEG, PNG,
WebP), plus `audio` (MP3/WAV). Videos are limited to 100 MB, PDFs/DOCX to 10 MB,
images to 5 MB, and audio to 20 MB. Links must use HTTP or HTTPS. Each account
may keep up to 10 samples. Public responses omit storage identifiers and user
email/password data.

## Project final work

The project Final Work area uses these routes. All are protected and limited to
the project owner and current members. Multipart uploads specify their type in the query and use `files` (multiple
files are supported for images); the `type` is `video`, `document`, `image`,
`audio`, or `link`, and `workType` is the submitter's role.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/projects/:id/deliverables` | List new deliverables and legacy videos as `type: video` |
| `POST` | `/projects/:id/deliverables` | Submit a file or HTTP(S) link |
| `PATCH` | `/projects/:id/deliverables/:deliverableId` | Owner review (`status`, `ownerFeedback`) or submitter replacement |
| `DELETE` | `/projects/:id/deliverables/:deliverableId` | Delete as submitter or project owner |

Review statuses are `submitted`, `approved`, and `changes_requested`. New
submissions notify the project owner; reviews notify the submitter. Project
room clients receive `deliverable:updated` Socket.IO events. Existing
`/tasks/upload-video/:projectId`, `/tasks/project/:projectId/videos`, and
`/tasks/video/:id/*` routes remain available.

## Account activity and passwords

`POST /auth/login` accepts `{ "identifier": "...", "password": "..." }`,
where the identifier is an email address or username. The legacy `email` field
is also accepted for existing clients. Email addresses and usernames are
case-insensitive; surrounding whitespace is ignored for the identifier.
`POST /auth/logout` revokes the current server-side session and records a
logout event. `POST /auth/change-password` requires the current password and a
new password of at least 12 characters with uppercase, lowercase, numeric, and
symbol characters. Temporary-password accounts may access only the password
change endpoint until they replace the temporary password. Login activity is
recorded for security and account management with retention configured by
`LOGIN_EVENT_RETENTION_DAYS`.
