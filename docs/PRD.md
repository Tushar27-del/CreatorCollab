# CreatorCollab — Product Requirements Document (PRD)

## 1. Product Overview
- **Name**: CreatorCollab — Creator Collaboration & Growth Platform
- **Tagline**: Create. Collaborate. Grow.
- **Stack**: MERN + Tailwind CSS + JWT + Socket.IO + Cloudinary

## 2. Problem Statement
Creators need complementary skills (video editing, design, writing, research, audio, social media). Discovery, communication, task tracking, and progress are fragmented across platforms.

## 3. Goals
1. Creator profiles with skills, experience, interests, portfolio
2. Skill-based collaborator search and filtering
3. Project creation, join requests, accept/reject
4. Project workspaces: tasks, chat, members, feedback
5. Real-time chat via Socket.IO
6. Feedback/ratings after project completion
7. Portfolio of completed contributions

## 4. Core User Journey
Register → Profile → Discover → Create/Join Project → Owner Accepts → Chat + Tasks → Complete → Feedback → Portfolio

## 5. Functional Requirements

### FR-01 Auth
- Register, login, logout with bcrypt + JWT
- Protected routes verify JWT; safe error messages

### FR-02 Creator Profile
- Fields: displayName, username, bio, skills, experienceLevel, interests, portfolioLinks, avatarUrl
- Public profile view; never expose passwordHash

### FR-03 Discovery
- Search by name, skill, interest; filter by experienceLevel
- Pagination, empty/loading/error states

### FR-04 Projects
- CRUD by owner; visibility public/private
- Fields: title, description, goals, requiredSkills, status, platform, difficultyLevel, maxMembers, duration, coverImage

### FR-05 Collaboration Requests
- Send/accept/reject/cancel; prevent duplicate pending requests
- Status: pending → accepted | rejected | cancelled

### FR-06 Tasks
- CRUD by project members; fields: title, assignee, priority (low/medium/high), status (todo/in_progress/in_review/done), dueDate
- Progress derived from task completion

### FR-07 Real-Time Chat
- Socket.IO rooms per project; membership verified server-side
- Messages persisted in MongoDB before broadcast

### FR-08 Feedback
- Eligible after project completed; 1–5 stars + optional comment
- One review per author/recipient/project; no self-rating

### FR-09 Portfolio
- Project-linked or external URL entries; visibility control

### FR-10 Notifications
- In-app for requests, task assignments, messages; read/unread status

### FR-11 Responsive + Accessible
- Desktop/tablet/mobile; semantic HTML; keyboard nav; focus rings; ARIA labels

## 6. MVP Scope
Auth → Profiles → Discovery → Projects → Requests → Tasks → Chat → Feedback → Portfolio → Notifications

## 7. Out of Scope (MVP)
Payments, video calling, AI matchmaking, social-media publishing, native mobile apps

## 8. Non-Functional Requirements
- Security: hashed passwords, JWT, authorization checks, rate limiting, input validation
- Performance: pagination, DB indexes
- Privacy: member-only workspace data
- Maintainability: modular structure, consistent error handling
