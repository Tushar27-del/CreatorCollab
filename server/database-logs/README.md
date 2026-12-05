# Databaselogs

The `Databaselogs` CLI provides local-terminal account and review management.
It never displays or records existing passwords or password hashes. Add-user
and reset-password commands print a strong one-time temporary password only
after the change succeeds; the user must replace it at first sign-in.

## Setup

1. Copy `server/.env.example` to `server/.env` and configure `MONGODB_URI`,
   `JWT_SECRET`, and `LOGIN_EVENT_RETENTION_DAYS` as appropriate.
2. Run commands from the `server/` directory:

Use `create-admin` once to bootstrap the owner. Then set
`DATABASE_LOGS_ADMIN_USERNAME` in the local `.env` to that active admin's
username. This prevents accidental self-suspension or self-deletion. Keep the
`.env` file private.

```powershell
npm run Databaselogs -- watch
npm run database-logs -- users --status=active
npm run database-logs -- users --online --search=riya
npm run database-logs -- history --user=riya --limit=50
npm run database-logs -- sessions
npm run database-logs -- add-user
npm run database-logs -- reset-password riya
npm run database-logs -- suspend riya
npm run database-logs -- activate riya
npm run database-logs -- force-logout riya
npm run database-logs -- delete-user riya
npm run database-logs -- delete-user riya --hard
npm run database-logs -- reviews
npm run database-logs -- reviews --hidden
npm run database-logs -- hide-review REVIEW_ID --reason="Policy violation"
npm run database-logs -- restore-review REVIEW_ID
npm run database-logs -- delete-review REVIEW_ID
npm run database-logs -- create-admin
npm run database-logs -- audit
```

Every mutating command asks for confirmation. Hard deletion also requires
typing `DELETE <username>` and is blocked while the account owns non-archived
projects. It removes sessions, notifications, portfolio items, AI suggestions
and their runs, project memberships, and connections. Feedback remains but
author/recipient references are anonymized. Project work-cost records are not
read or modified by this feature.

Soft deletion revokes sessions, preserves account history, and replaces the
email with a unique `deleted+<id>@deleted.invalid` address so the original
email can be reused. A deleted account cannot sign in.

## Live watch and retention

The viewer checks MongoDB's `hello` response. Replica-set/sharded deployments
use change streams; deployments without that capability poll `LoginEvent` every
two seconds. If a change stream fails at runtime it falls back to polling. The
viewer displays online sessions based on activity in the preceding two minutes.

`database-logs.log` contains one sanitized JSON event per line and rotates at
5 MB, retaining five files including the active file. IPs are truncated before
storage; the file records a coarse browser/device label rather than a raw
user-agent. The MongoDB `LoginEvent` TTL is controlled by
`LOGIN_EVENT_RETENTION_DAYS` (default 90). Protect the database and local log
directory as sensitive security records.

The `watch` and `history` commands display events in columns for time, event,
username, note, and truncated IP. A login event identifies the username and
notes that sign-in succeeded. Passwords, password hashes, tokens, and other
authentication secrets are never included in the log or its notes.

Use a least-privilege MongoDB database account, restrict the Atlas IP access
list, and require HTTPS in production. Do not put database URIs or other
secrets in source control.
