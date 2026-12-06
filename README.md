# CreatorCollab — Create. Collaborate. Grow.

A MERN-stack platform for content creators to discover collaborators, manage projects, track tasks, chat in real time, exchange feedback, and build portfolios.

## Tech Stack
- **Frontend**: React 18 + Vite + Tailwind CSS + React Router v6 + Framer Motion
- **Backend**: Node.js + Express.js + Socket.IO
- **Database**: MongoDB + Mongoose
- **Auth**: JWT + bcrypt
- **Storage**: Cloudinary (avatar/media uploads)

## Setup

### Prerequisites
- Node.js 18+
- MongoDB running locally or a MongoDB Atlas URI

### 1. Clone and install
```bash
git clone <repo-url>
cd creatorcollab
npm install          # installs concurrently at root
npm run install:all  # installs client and server dependencies
```

### 2. Configure environment variables

**Server** — copy and fill in:
```bash
cp server/.env.example server/.env
```
Required: `MONGODB_URI`, `JWT_SECRET`

Set `MONGODB_URI` to your own database. For local MongoDB, use a local
connection string such as `mongodb://127.0.0.1:27017/creatorcollab`. For Atlas,
create a free cluster, add a database user and allowed IP address, then copy
the application connection string from Atlas and replace its placeholders.
Generate a unique JWT secret for this app; do not reuse a secret from another
project.

Profile enhancement uses the optional `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and
`OPENAI_MODEL` settings. Without a configured provider, the rest of the app
continues to work and enhancement requests report that AI is unavailable.
`AI_AUTO_DAILY_LIMIT` controls the per-user daily run cap (default: `5`).

When Cloudinary credentials are configured, videos are stored in Cloudinary.
Without them, video uploads are stored locally under `server/uploads/videos`,
so Cloudinary is optional for local development. Local video files are not
automatically shared with other deployments or devices.

**Client** — copy and fill in (optional, defaults to `/api` proxy):
```bash
cp client/.env.example client/.env
```

### 3. Seed sample data
```bash
cd server && npm run seed
# Set DEMO_SEED_PASSWORD in server/.env before running this command.
```

### 4. Run both apps
```bash
# From project root:
npm run dev
# Client → http://localhost:5173
# Server → http://localhost:5000
```

Or run separately:
```bash
cd client && npm run dev
cd server && npm run dev
```

## Production deployment

The app is not tied to a hosting provider. Deploy the client and API behind a
same-origin HTTPS reverse proxy (or configure equivalent path routing):

- Build the client with `npm ci --prefix client` and
  `npm run build --prefix client`. Set `VITE_API_BASE_URL` at build time if
  the API is not available at `/api/v1` on the client origin.
- Install and start the API with `npm ci --prefix server` and
  `npm start --prefix server`.
- Route `/api` and `/uploads` to the API, and route `/socket.io` with WebSocket
  support. Configure the client host to serve the SPA entry point for app
  routes.
- Set `NODE_ENV=production`, `MONGODB_URI`, a unique `JWT_SECRET` of at least
  32 characters, `CLIENT_URL` to the public HTTPS client origin, and valid
  Cloudinary credentials. The API now fails at startup if these production
  settings are missing or still contain example values.
- Allow the API host to reach MongoDB, and configure MongoDB network access for
  that host. Keep all secrets in the hosting provider's secret manager; never
  bundle server secrets into the client build.
- Confirm `GET /api/v1/health` returns `{"status":"ok"}` after deployment.

The server's local upload fallback is suitable for development only; ephemeral
deployment filesystems can discard uploads. Production startup therefore
requires Cloudinary. `CLIENT_URL` must be the exact HTTPS origin, without a
trailing slash. Do not run `npm run seed` against a production database; the
seed command rejects production mode.

Run the isolated backend checks with `npm test --prefix server`. The legacy
`npm run test:auth-integration --prefix server` suite expects an API already
running on port 5000 and writes test accounts/events; use only with a
disposable database.

### Deploying the frontend to Vercel

The Vite client can be deployed as its own Vercel project:

1. Import the repository in Vercel and set **Root Directory** to `client`.
2. Use the Vite defaults: build command `npm run build`, output directory
   `dist`. `client/vercel.json` enables client-side route refreshes.
3. Add `VITE_API_BASE_URL` to the Vercel Production environment, set to the
   separately hosted API URL ending in `/api/v1` (for example,
   `https://api.your-domain.com/api/v1`), then redeploy.
4. On the API host, set `CLIENT_URL` to the exact Vercel production origin.
   The frontend uses this API origin for both HTTP requests and Socket.IO.

Do not deploy the current `server.js` directly as a Vercel Function. It starts
a custom HTTP/Socket.IO server and stores resume uploads on local disk. Vercel
Functions require a function entry point and durable external file storage;
adapting this backend would be a separate migration. Vercel Functions also
have a 4.5 MB request-body limit by default, while this API accepts uploads up
to 100 MB. Keep the API on a long-running Node host for now and use persistent
storage there for resumes.

## API Base URL
All endpoints: `http://localhost:5000/api/v1`

### Key endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Get JWT |
| GET | `/auth/me` | Current user |
| GET | `/dashboard/summary` | Dashboard stats |
| GET | `/dashboard/recommended-projects` | Skill-matched projects |
| GET | `/dashboard/upcoming-tasks` | User's upcoming tasks |
| GET | `/users?q=` | Search creators |
| POST | `/projects` | Create project |
| GET | `/projects` | List projects |
| POST | `/projects/:id/requests` | Request to join |
| GET | `/projects/:id/budget` | View permitted work agreements and totals |
| PUT | `/projects/:id/budget/:memberId/range` | Set a member's agreed-work price range (owner) |
| POST | `/projects/:id/budget/:memberId/offer` | Submit a work price offer (member) |
| PATCH | `/projects/:id/budget/:memberId/decision` | Agree to or decline an offer (owner) |
| POST | `/ai/enhance` | Prepare profile enhancement suggestions |
| GET | `/ai/suggestions?status=pending` | List the signed-in user's suggestions |
| PATCH | `/ai/suggestions/:id` | Accept, dismiss, or undo a suggestion |
| POST | `/ai/suggestions/accept-all` | Apply selected or all pending suggestions |
| PATCH | `/users/me/ai-settings` | Set profile enhancement mode |

### Work cost (Budget)
Project owners can record each current member's role and planned price range.
Members can submit a price offer, which is flagged as in-range or outside-range;
the owner can agree or decline it. Agreed totals are derived from agreement
records. The feature only records numbers agreed for work: it does not collect
or transfer money, and no payment gateway is included. Members can only view
their own agreement and the project agreed total.

### AI profile enhancement
Profile enhancement defaults to **Suggest**: improvements are prepared for
review and do not change the profile until accepted. **Auto-apply** is an
explicit opt-in; it updates only validated thin/empty fields and stores the
original value for undo. **Off** disables enhancement. The provider receives
the user's profile and portfolio text plus verified platform facts; it does
not receive credentials, email, other users' data, private project content,
chat, task contents, or work costs. See [the API guide](docs/API.md) for routes
and response behavior.

### Databaselogs account administration
From a terminal in `server/`, run `npm run Databaselogs -- watch` for the
sanitized live account activity feed. The same CLI provides account listing,
password reset with one-time temporary credentials, suspension, session
revocation, deletion, and review moderation. Existing passwords and hashes are
never displayed. See [the Databaselogs guide](server/database-logs/README.md)
for all commands, retention, and deletion policy. Login activity is recorded
for security and account management with configurable retention.

## Project Structure
```
creatorcollab/
├── client/          React frontend
├── server/          Express backend
├── docs/            PRD, ARCHITECTURE, RULES, DESIGN, TASKS, MEMORY
├── package.json     Root (concurrently)
└── .gitignore
```

## Seed Account
`npm run seed` creates the demo user and sample data. Set `DEMO_SEED_PASSWORD`
in `server/.env` to a password of your choice before running the seed script.
