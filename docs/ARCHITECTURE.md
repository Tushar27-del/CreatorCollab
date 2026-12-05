# CreatorCollab — System Architecture

## 1. Stack
| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Tailwind CSS + React Router v6 + Framer Motion |
| Backend | Node.js + Express.js |
| Database | MongoDB + Mongoose |
| Real-time | Socket.IO |
| Auth | JWT + bcrypt |
| Storage | Cloudinary |
| Version Control | Git + GitHub |

## 2. High-Level Flow
```
React Client  ──HTTPS/REST──►  Express API  ──►  MongoDB
                                    │
                              Socket.IO (chat/notifs)
                                    │
                              Cloudinary (media)
```

## 3. Repository Layout
```
creatorcollab/
├── client/
│   └── src/
│       ├── components/layout/   Sidebar, Topbar, AppLayout
│       ├── components/ui/       Button, Avatar, Badge, ProgressBar, Card, Skeleton
│       ├── components/dashboard/ WelcomeBanner, StatCard, ProjectCard, ProfileCard,
│       │                         GrowthJourney, UpcomingTasks, CtaBanner
│       ├── context/             AuthContext
│       ├── data/                mockData.js
│       ├── features/            auth, creators, projects, tasks, chat, feedback, portfolio, notifications
│       ├── hooks/               useFetch.js
│       ├── pages/               All page components
│       ├── routes/              ProtectedRoute
│       ├── services/            api.js (axios + JWT interceptor)
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
└── server/
    └── src/
        ├── config/              db.js
        ├── controllers/         authController, dashboardController
        ├── middleware/          auth.js (protect)
        ├── models/              User, Project, Task, WorkAgreement, Message,
        │                        CollaborationRequest, Feedback, PortfolioItem, Notification
        ├── routes/              auth, dashboard, users, projects, tasks, notifications
        ├── services/
        ├── sockets/
        ├── validators/
        ├── app.js
        ├── server.js
        └── seed.js
```

## 4. Data Models

### User
displayName, username (unique), email (unique), passwordHash, bio, skills[], interests[],
experienceLevel, avatarUrl, portfolioLinks[], profileVisibility,
role, gamificationLevel, xp, xpToNext, growthStep (1-6), connections[]

### Project
title, description, goals, requiredSkills[], owner, members[{user, role}],
visibility, status, platform, difficultyLevel, maxMembers, duration, coverImage

### Task
project, title, description, assignee, createdBy, priority (low/medium/high),
status (todo/in_progress/in_review/done), dueDate

### WorkAgreement
project, member, role, minPrice, maxPrice, offerPrice, agreedPrice, currency,
status (open/proposed/outside_range/agreed/declined), history[]
— unique index: project+member; agreed totals are derived from agreedPrice

### Message
project, sender, content, createdAt

### CollaborationRequest
project, sender, recipient, message, status (pending/accepted/rejected/cancelled)

### Feedback
project, author, recipient, rating (1-5), comment
— unique index: author+recipient+project

### PortfolioItem
owner, title, description, roleOrContribution, project?, externalUrl, mediaUrls[], visibility

### Notification
recipient, type, title, body, relatedEntityType, relatedEntityId, readAt

## 5. API Routes (all under /api/v1)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /auth/register | — | Create account |
| POST | /auth/login | — | Get JWT |
| GET | /auth/me | ✓ | Current user |
| GET | /dashboard/summary | ✓ | Stats + XP |
| GET | /dashboard/recommended-projects | ✓ | Skill-matched |
| GET | /dashboard/upcoming-tasks | ✓ | Next tasks |
| GET | /dashboard/notification-count | ✓ | Bell badge |
| GET | /dashboard/unread-message-count | ✓ | Msg badge |
| GET/PATCH | /users/me | ✓ | Own profile |
| GET | /users/:username | — | Public profile |
| GET | /users?q= | ✓ | Search creators |
| POST | /projects | ✓ | Create project |
| GET | /projects | ✓ | List projects |
| GET/PATCH | /projects/:id | ✓ | Project detail |
| POST | /projects/:id/requests | ✓ | Join request |
| GET | /projects/:id/requests | ✓ | Owner views |
| PATCH | /requests/:id | ✓ | Accept/reject |
| GET/POST | /tasks/project/:id | ✓ | Project tasks |
| GET | /tasks/mine | ✓ | Tasks assigned to or created by current user |
| PATCH/DELETE | /tasks/:id | ✓ | Update task |
| GET | /projects/:id/budget | ✓ | Role-restricted work agreements and totals |
| PUT | /projects/:id/budget/:memberId/range | ✓ | Owner sets member price range |
| POST | /projects/:id/budget/:memberId/offer | ✓ | Member submits work price offer |
| PATCH | /projects/:id/budget/:memberId/decision | ✓ | Owner agrees or declines offer |
| GET | /notifications | ✓ | List notifs |
| PATCH | /notifications/:id/read | ✓ | Mark read |

## 6. Socket.IO Events
| Direction | Event | Description |
|-----------|-------|-------------|
| Client→Server | project:join | Join project room (membership verified) |
| Client→Server | message:send | Send message (membership verified) |
| Server→Client | project:joined | Confirmed join |
| Server→Client | message:new | Broadcast persisted message |
| Server→Client | message:error | Error feedback |
| Server→Client | notification:new | Real-time notification |

## 7. Security
- Passwords hashed with bcrypt (cost 12)
- JWT verified on every protected route and socket connection
- Ownership/membership checked server-side — never trust client-supplied IDs
- Rate limiting on /auth/* (20 req / 15 min)
- CORS restricted to CLIENT_URL
- Secrets in .env only — never committed
- Work cost records agreed prices only; CreatorCollab does not collect or transfer money

## 8. Environment Variables
```
# server/.env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/creatorcollab
JWT_SECRET=<long random string>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
NODE_ENV=development

# client/.env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```
