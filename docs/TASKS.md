# CreatorCollab — TASKS.md

Legend: `[ ]` pending · `[/]` in progress · `[x]` complete

## Phase 0A — Frontend Audit
- [x] Inspect existing frontend — none found; building from scratch
- [x] Record framework: React 18 + Vite + Tailwind CSS + React Router v6
- [x] Record folder structure in MEMORY.md

## Phase 0 — Project Setup
- [x] Root monorepo with concurrently dev script
- [x] client/ Vite React app scaffolded manually
- [x] server/ Node/Express app scaffolded
- [x] .gitignore, .env.example files
- [x] docs/ directory with PRD, ARCHITECTURE, RULES, DESIGN, TASKS, MEMORY

## Phase 1 — Backend Foundation
- [x] Express app with CORS, JSON body parsing, error handler
- [x] MongoDB connection via Mongoose (config/db.js)
- [x] Health endpoint GET /api/v1/health
- [x] Rate limiting on auth routes
- [ ] Request validation middleware (Joi/express-validator)
- [ ] Automated tests setup

## Phase 2 — Authentication
- [x] User model (all fields including gamification)
- [x] POST /api/v1/auth/register (bcrypt, duplicate check)
- [x] POST /api/v1/auth/login (JWT)
- [x] GET /api/v1/auth/me (protected)
- [x] protect middleware
- [x] Frontend Login + Register pages
- [x] AuthContext + ProtectedRoute
- [ ] Test invalid credentials, duplicate accounts

## Phase 3 — Creator Profiles & Discovery
- [x] GET/PATCH /api/v1/users/me
- [x] GET /api/v1/users/:username (public profile)
- [x] GET /api/v1/users?q= (search with filters)
- [x] FindCollaboratorsPage (mock data, filter UI)
- [x] ProfilePage
- [ ] Avatar upload via Cloudinary
- [ ] Onboarding flow

## Phase 4 — Projects & Collaboration Requests
- [x] Project model (all fields including dashboard fields)
- [x] POST/GET /api/v1/projects
- [x] GET/PATCH /api/v1/projects/:id
- [x] POST /api/v1/projects/:id/requests
- [x] GET /api/v1/projects/:id/requests
- [x] PATCH /api/v1/requests/:id (accept/reject/cancel)
- [x] MyProjectsPage (mock data shell)
- [ ] Create/Edit project form page
- [ ] Project workspace page (tabs: overview, tasks, chat, members, feedback)

## Phase 5 — Tasks & Progress
- [x] Task model
- [x] GET/POST /api/v1/tasks/project/:projectId
- [x] PATCH/DELETE /api/v1/tasks/:id
- [x] TasksPage (mock data shell)
- [ ] Task board/list within project workspace
- [ ] Progress derived from task completion

## Phase 6 — Chat & Notifications
- [x] Socket.IO server with JWT auth middleware
- [x] project:join / message:send events with membership check
- [x] Message model + persistence before broadcast
- [x] Notification model
- [x] GET /api/v1/notifications
- [x] PATCH /api/v1/notifications/:id/read
- [x] NotificationsPage (mock data shell)
- [x] MessagesPage (shell)
- [ ] Chat UI component wired to Socket.IO

## Phase 7 — Feedback & Portfolio
- [x] Feedback model (unique index prevents duplicate reviews)
- [x] PortfolioItem model
- [x] FeedbackPage (shell)
- [x] PortfolioPage (shell)
- [ ] Feedback submission API + eligibility check
- [ ] Portfolio CRUD API + UI

## Phase 8 — Polish & Quality
- [ ] Loading/skeleton states on all async sections
- [ ] Responsive layout verification
- [ ] Accessibility audit
- [ ] Database indexes verified
- [ ] Security review
- [ ] Seed script tested end-to-end

## Phase 9 — Dashboard Integration
- [x] Dashboard model fields added (User + Project)
- [x] GET /api/v1/dashboard/summary
- [x] GET /api/v1/dashboard/recommended-projects
- [x] GET /api/v1/dashboard/upcoming-tasks
- [x] GET /api/v1/dashboard/notification-count
- [x] GET /api/v1/dashboard/unread-message-count
- [x] WelcomeBanner, StatCard, ProjectCard, ProfileCard, GrowthJourney, UpcomingTasks, CtaBanner components
- [x] HomePage wired to mock data (same shape as API)
- [x] Seed script with screenshot sample data
- [ ] Wire HomePage to real API endpoints (replace mockData imports)
- [ ] Animated stat numbers (Framer Motion, respect reduced-motion)
- [ ] Responsive breakpoints verified

## Phase 10 — Work Cost (Budget)
- [x] Verify whether a Budget/Payment/Cost screen already exists in the frontend
- [x] Create WorkAgreement model, indexes, and validators
- [x] Implement GET budget, PUT range, POST offer, and PATCH decision endpoints
- [x] Enforce owner, member, and outsider permissions on every endpoint
- [x] Emit notifications for range, offer, and decision events
- [x] Build the Budget tab with owner/member views, loading, empty, and error states
- [ ] Add the Educational YouTube Series work-agreement seed data (not verified against a running MongoDB)
- [x] Test permissions, offer range classification, agreed-price lock, invalid prices, and archived-project blocking
- [x] Update README, API docs, and MEMORY.md

## Phase 12 — Automatic AI Profile Enhancement
- [x] Check existing AI, settings, and profile-strength UI
- [x] Add `aiEnhanceMode` and `AiSuggestion` collection with indexes
- [x] Implement deterministic thin-profile detection
- [x] Implement platform-facts builder and mocked-provider service tests
- [x] Implement triggers, debounce, input-hash skip, and daily limit
- [x] Implement protected endpoints, ownership checks, validation, and auto-apply safeguards
- [x] Build dashboard review panel, settings, AI badges, and undo UI
- [ ] Add thin-profile seed and prepared suggestion (seed added; execution unverified because MongoDB is unavailable)
- [x] Verify tests for truthfulness, modes, edits, dismissal, limits, ownership, and invalid AI output
- [x] Complete security review and exclude login history from public user responses
- [x] Update README, API guide, `.env.example`, and MEMORY.md

## Phase 13 — Databaselogs (Account and Login Administration)
- [x] Add account status/role/password metadata and Session, LoginEvent, AdminAuditLog models/indexes
- [x] Track login, failed login, registration, logout, and forced logout events with masked identifiers and truncated IPs
- [x] Enforce active status, revocable sessions, database-backed admin authorization, and temporary-password change requirement
- [x] Add logout and change-password API; wire logout UI and forced password-change screen
- [x] Build sanitized rotating log writer and CLI commands for users, history, sessions, accounts, and reviews
- [x] Add change-stream watch with polling fallback and configurable LoginEvent retention
- [x] Document soft/hard deletion cascade and ensure hard delete leaves feedback anonymized and work-cost data untouched
- [ ] Verify all CLI state changes and live-watch behavior against a running MongoDB (MongoDB is unavailable in this environment)
- [ ] Add/verify no-secret API/log output, failed-login masking, suspension/revocation, and temporary-password display tests
- [x] Update README, CLI guide, `.env.example`, privacy text, and MEMORY.md

## Phase 14 — Code and File Hygiene
- [x] Audit repository references and remove unreferenced `client/src/hooks/useLocalStorage.js`, `client/src/components/config/db.js`, `client/src/components/config/model/User.js`, and `client/src/components/config/model/server.js`
- [x] Retain `q-dev-chat-2026-10-10.md` as project planning history; no runtime imports reference it
- [x] Run client production build after each removal (all four builds passed)
- [x] Run server tests after each removal (each run: 82 tests, 56 passed, 18 failed; auth/API tests cannot connect to localhost:5000 and two AI authorization assertions return 401 instead of 200)
- [x] Record that no lint script is configured and no Git baseline is available
