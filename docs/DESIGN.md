# CreatorCollab — UI/UX Design Guide

## 1. Design Tokens
```
Primary:        #5B5BF0  (indigo/violet — buttons, active states, progress)
Sidebar bg:     #0F1330 → #2A2F6B  (dark navy gradient)
App bg:         #F4F6FB
Card bg:        #FFFFFF  radius: 16px  shadow: 0 4px 20px rgba(20,20,60,0.06)
Success:        #22A55B
Warning:        #F5B400
Danger:         #EF4444
Stat card bgs:  lavender #F1ECFF · mint #E8F8EF · sky #E7F2FF · cream #FFF6DD
Font:           Inter (400/500/700) + Caveat (handwritten accents only)
```

## 2. Layout (Desktop 1536px)
- Fixed left sidebar: ~287px, full height, dark gradient
- Top bar: white, ~74px, spans content area
- Content: center column (flex-1) + right column (~330px)
- Below 1280px: right column moves below center
- Below 1024px: sidebar collapses to icons
- Mobile: bottom nav or hamburger drawer; cards stack single column

## 3. Sidebar
- Logo: group icon + "Creator" (white) + "Collab" (indigo)
- Nav items: Home, Find Collaborators, My Projects, Tasks, Messages (badge), Growth, Feedback, Portfolio — then Profile, Settings
- Active state: filled indigo pill
- Bottom promo card: dark purple gradient

## 4. Top Bar
- Search input (~590px, light bg, debounced 300ms → /discover?q=)
- Bell icon with red unread badge
- Chat bubble icon
- User avatar + name + role + chevron dropdown

## 5. Home Dashboard Components
| Component | Description |
|-----------|-------------|
| WelcomeBanner | Hero card, bg photo, time-of-day greeting, 2 CTA buttons, handwritten text |
| StatCard ×4 | Pastel bg, circular icon, animated number, label |
| ProjectCard ×3 | Platform strip, difficulty badge, skill tags, members/duration, View Project btn |
| CtaBanner | Dark navy, bg photo, white CTA button, handwritten accent |
| ProfileCard | Avatar, name, @handle, role pill, level, XP progress bar, quote |
| GrowthJourney | 6-step vertical stepper (done=green, active=indigo, pending=gray) |
| UpcomingTasks | Colored priority dot, title, due label, priority badge |

## 6. Component Variants
- **Button**: primary · secondary · outline · destructive · ghost
- **Badge**: default · primary · success · warning · danger
- **Avatar**: sm (32px) · md (40px) · lg (56px) · xl (80px) — initials fallback
- **Skeleton**: animate-pulse gray blocks for loading states

## 7. Interaction Rules
1. Every control has a visible label and focus ring
2. Confirm destructive actions (archive project, delete task)
3. Prevent duplicate form submissions while loading
4. Keep form values on recoverable validation errors
5. Show connection status in chat
6. Hide actions the user is not authorized to perform
7. Hover: slight card lift + shadow; button: darker indigo

## 8. Accessibility
- Semantic HTML, proper heading hierarchy (h1 per page)
- All icon buttons have aria-label
- Form inputs have associated labels
- Sufficient color contrast (WCAG AA)
- Keyboard navigable; visible focus rings
- No color-only status communication
- Respect `prefers-reduced-motion`

## 9. Responsive Breakpoints
| Breakpoint | Behavior |
|-----------|----------|
| < 640px (mobile) | Single column, hamburger/bottom nav |
| 640–1024px (tablet) | Sidebar icon-only, 2-col cards |
| 1024–1280px (laptop) | Full sidebar, right column hidden |
| > 1280px (desktop) | Full 3-zone layout |
