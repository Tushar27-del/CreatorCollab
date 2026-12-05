# CreatorCollab — MEMORY.md

## Project Identity
- Name: CreatorCollab — Creator Collaboration & Growth Platform
- Tagline: Create. Collaborate. Grow.
- Academic context: Mini Project-II, 2025–26, DIEMS, CSE
- Team: Aditya Kondke (CS4253), Tushar Ambhore (CS4223), Salman Shaikh (CS4219)

## Decision Log (newest first)

| Date | Decision | Reason |
|------|----------|--------|
| 2026-11-08 | Removed unused `client/src/hooks/useLocalStorage.js` and unreferenced client-side `components/config/db.js`, `components/config/model/User.js`, and `components/config/model/server.js`. Retained `q-dev-chat-2026-10-10.md` as project planning history. Client builds passed after each removal. Server tests reported 56/82 passing; failures include unavailable localhost:5000 and two AI authorization assertions returning 401. No lint script or Git baseline is available. | One-time code/file hygiene cleanup |
| 2026-11-08 | Databaselogs provides local CLI account/session/review administration, but never exposes passwords or hashes; generated temporary passwords are shown once and only hashes are stored. IPs are truncated; login events have configurable retention. Soft delete anonymizes reusable email; hard delete is blocked until owned projects are archived/transferred and removes sessions, notifications, portfolio, AI data and memberships while anonymizing feedback references. The feature never reads chat, private project content, or work-cost data. | Part M credential-privacy boundary and cascade policy |
| 2026-11-08 | AI profile enhancement defaults to suggest; auto-apply requires explicit opt-in and preserves originals for undo. AI uses only the user's own profile/portfolio text and verified platform facts; no matchmaking or AI decisions about requests, tasks, feedback, ratings, or work costs | Part L scope and privacy/truthfulness rules |
| 2026-11-08 | Work cost records store agreed prices only; CreatorCollab does not process payments | Part J scope decision; payment gateways and money transfer are out of scope |
| 2026-10-09 | No existing frontend found — built from scratch using Part B spec | Empty workspace confirmed |
| 2026-10-09 | API prefix `/api/v1` used everywhere | Part I reconciliation rule |
| 2026-10-09 | Dashboard endpoints placed under `/api/v1/dashboard/` | Avoids collision with `/projects/recommended` list endpoint |
| 2026-10-09 | Task priority stored lowercase (low/medium/high); UI maps to display labels | Part I enum rule |
| 2026-10-09 | `gamificationLevel` for XP level; `difficultyLevel` for project; `experienceLevel` for profile | Part I naming collision rule |
| 2026-10-09 | growthStep and xp computed/awarded server-side only; client cannot set them directly | Part I scope guard |
| 2026-10-09 | MVP chat: text-only with Socket.IO + MongoDB persistence | PRD FR-07 |
| 2026-10-09 | Feedback unique index: one review per author/recipient/project | PRD FR-08 |
| 2026-10-09 | Project progress derived from task completion, not stored separately | RULES data rule 8 |
| 2026-10-09 | Banner photos use Unsplash URLs as placeholders (no hot-linking owned images) | Part I placeholder media rule |

## Frontend Structure (built from scratch)
```
client/src/
  components/
    layout/   Sidebar, Topbar, AppLayout
    ui/       Button, Avatar, Badge, ProgressBar, Card, Skeleton, SkeletonCard
    dashboard/ WelcomeBanner, StatCard, ProjectCard, ProfileCard, GrowthJourney, UpcomingTasks, CtaBanner
  context/    AuthContext
  data/       mockData.js (same shape as API responses)
  hooks/      useFetch.js
  pages/      HomePage, LoginPage, RegisterPage, FindCollaboratorsPage, MyProjectsPage,
              TasksPage, MessagesPage, GrowthPage, FeedbackPage, PortfolioPage,
              ProfilePage, SettingsPage, NotificationsPage, NotFoundPage
  routes/     ProtectedRoute
  services/   api.js (axios client with JWT interceptor)
```

Unused frontend files removed during the Phase 14 hygiene audit: `hooks/useLocalStorage.js`,
`components/config/db.js`, `components/config/model/User.js`, and
`components/config/model/server.js`. `q-dev-chat-2026-10-10.md` remains as planning
history and is not imported by runtime code.

## Backend Structure
```
server/src/
  config/     db.js
  controllers/ authController.js, dashboardController.js
  middleware/  auth.js (protect)
  models/     User.js, Project.js, index.js (Task, Message, CollaborationRequest, Feedback, PortfolioItem, Notification, AiSuggestion, AiEnhancementRun, Session, LoginEvent, AdminAuditLog)
  services/   profileEnhancement.js, aiEnhancementProvider.js, aiEnhancementService.js
  routes/     ai.js (profile enhancement)
  database-logs/ database-logs.js, accountManagement.js, logWriter.js (local CLI)
  routes/     auth.js, dashboard.js, users.js, projects.js, tasks.js (also exports requestRouter, notificationRouter)
  app.js      Express app
  server.js   HTTP + Socket.IO server
  seed.js     Sample data (Aadi / aadi@example.com / password123)
```

## Current Status
- Phase 0–2 complete (setup, auth, models, dashboard components)
- Phases 3–7 have shell pages and API routes; need full implementation
- Dashboard wired to mock data; ready to switch to real API once backend is running
- No secrets committed; .env.example files provided
- WorkAgreement records project-member price ranges, offers, decisions, and history; the agreed total is derived from agreed prices.
- `User.aiEnhanceMode` defaults to `suggest`; `AiSuggestion` stores private review/undo data and must never be exposed on public profile responses.
- Profile enhancement is optional and uses the existing OpenAI-compatible provider configuration. Failures do not block normal app features; prompt/response content is not logged.
- Databaselogs uses server-side `accessRole` checks and revocable `Session` records. `LoginEvent` TTL retention defaults to 90 days; persisted and file-log IPs are truncated.
- User hard deletion is allowed only after owned projects are archived/transferred; the feature leaves work-cost records untouched and does not expose chat or private project content.
