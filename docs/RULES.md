# CreatorCollab — Engineering Rules

## 1. Product Rules
1. Build a creator collaboration platform — not a freelance marketplace
2. Core workflow: discover → create/join → collaborate → tasks → feedback → portfolio
3. No payments, video calls, AI matching, or social integrations without approval
4. Stay focused on MVP defined in PRD.md

## 2. Technology Rules
1. MERN stack only (MongoDB, Express, React, Node)
2. Tailwind CSS for all styling
3. JWT + bcrypt for auth
4. Socket.IO for real-time
5. Cloudinary for approved media
6. Git + GitHub for version control

## 3. Code Organization
1. Frontend features grouped by domain in `features/`
2. Backend: routes → controllers → services → models (thin controllers)
3. Shared UI components in `components/ui/`
4. Centralized API client in `services/api.js`
5. No duplicated business logic

## 4. Security Rules
1. Never store plaintext passwords
2. Never commit `.env`, tokens, or secrets
3. Never return `passwordHash` to the client
4. Verify JWT on every protected REST route and socket connection
5. Check ownership/membership server-side on every protected action
6. Never trust role, owner ID, or membership from the browser
7. Validate all inputs: body, query, params, uploads, socket payloads
8. Rate limit auth and abuse-prone endpoints
9. Safe error messages — no stack traces to client

## 5. Data & API Rules
1. API prefix: `/api/v1`
2. Consistent JSON response shape `{ data }` or `{ message }`
3. Paginate lists (creators, projects, messages, notifications)
4. DB indexes on unique fields and common query fields
5. Enums stored lowercase; UI maps to display labels
6. ISO 8601 dates in API responses
7. Prevent duplicate pending requests and duplicate reviews server-side
8. Derive project progress from task states — do not store inconsistent cached %

## 6. Git Rules
1. Branch names: `feature/creator-search`, `fix/auth-token`
2. Commit messages: `feat: add skill filters`, `fix: prevent duplicate requests`
3. Never commit `node_modules`, `.env`, build output
4. Update `TASKS.md` when task status changes
5. Update `MEMORY.md` when an architectural decision is made

## 7. Testing Rules
1. Test auth, authorization, validation, and core business logic
2. Test both allowed and denied access paths
3. Add regression tests for fixed bugs
4. Do not mark a task complete without verification

## 8. Definition of Done
A feature is done when:
- Requirements and permissions are implemented
- Validation and error states are present
- Responsive UI is usable
- Tests pass or gaps are recorded
- No secrets exposed
- `TASKS.md` is updated
