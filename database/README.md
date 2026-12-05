# CreatorCollab — Database Documentation

## Connection
- **Provider**: MongoDB Atlas
- **URI**: stored in `server/.env` as `MONGODB_URI` — never commit this file
- **Database name**: `creatorcollab`

## VS Code MongoDB Extension Setup
1. Install **MongoDB for VS Code** (extension ID: `mongodb.mongodb-vscode`)
2. Open the MongoDB panel (leaf icon in the sidebar)
3. Click **Add Connection** → paste your `MONGODB_URI`
4. Browse collections live inside VS Code

## Collections

### `users`
| Field | Type | Notes |
|-------|------|-------|
| displayName | String | required |
| username | String | unique, lowercase |
| email | String | unique, lowercase |
| passwordHash | String | bcrypt — never exposed to client |
| bio | String | |
| skills | [String] | alias-matched on search |
| interests | [String] | |
| experienceLevel | String | beginner / intermediate / advanced |
| avatarUrl | String | |
| portfolioLinks | [String] | |
| profileVisibility | String | public / private |
| role | String | default: Creator |
| gamificationLevel | Number | computed server-side |
| xp | Number | computed server-side |
| xpToNext | Number | computed server-side |
| growthStep | Number | 1–6 |
| openToWork | Boolean | |
| hiring | Boolean | |
| resumeUrl | String | `/api/v1/resume/file/:filename` |
| resumeOriginalName | String | original filename |
| loginHistory | Array | `{ date, ip, userAgent, status }` — last 50 |
| isAdmin | Boolean | default: false |

**Indexes**: `username`, `skills`

### `projects`
| Field | Type | Notes |
|-------|------|-------|
| title | String | required |
| description | String | |
| goals | String | |
| requiredSkills | [String] | |
| owner | ObjectId → User | |
| members | [{ user, role }] | |
| visibility | String | public / private |
| status | String | open / in_progress / completed / archived |
| platform | String | youtube / instagram / podcast / other |
| difficultyLevel | String | beginner_friendly / intermediate / any_level |
| maxMembers | Number | |
| duration | String | |
| coverImage | String | |

**Indexes**: `requiredSkills`, `status`

### `tasks`
| Field | Type | Notes |
|-------|------|-------|
| project | ObjectId → Project | |
| title | String | required |
| description | String | |
| assignee | ObjectId → User | |
| createdBy | ObjectId → User | |
| priority | String | low / medium / high |
| status | String | todo / in_progress / in_review / done |
| dueDate | Date | |

**Index**: `{ project, assignee }`

### `messages`
| Field | Type | Notes |
|-------|------|-------|
| project | ObjectId → Project | |
| sender | ObjectId → User | |
| content | String | |

**Index**: `{ project, createdAt }`

### `collaborationrequests`
| Field | Type | Notes |
|-------|------|-------|
| project | ObjectId → Project | |
| sender | ObjectId → User | |
| recipient | ObjectId → User | |
| message | String | |
| status | String | pending / accepted / rejected / cancelled |

**Index**: `{ project, sender, status }` (prevents duplicate pending)

### `feedbacks`
| Field | Type | Notes |
|-------|------|-------|
| project | ObjectId → Project | |
| author | ObjectId → User | |
| recipient | ObjectId → User | |
| rating | Number | 1–5 |
| comment | String | |

**Unique index**: `{ project, author, recipient }` (one review per pair per project)

### `portfolioitems`
| Field | Type | Notes |
|-------|------|-------|
| owner | ObjectId → User | |
| title | String | required |
| description | String | |
| roleOrContribution | String | |
| project | ObjectId → Project | optional |
| externalUrl | String | |
| mediaUrls | [String] | |
| visibility | String | public / private |

### `notifications`
| Field | Type | Notes |
|-------|------|-------|
| recipient | ObjectId → User | |
| type | String | join_request / request_accepted / request_rejected |
| title | String | |
| body | String | |
| relatedEntityType | String | |
| relatedEntityId | ObjectId | |
| readAt | Date | null = unread |

**Index**: `{ recipient, readAt }`

## Export Collections to JSON

```bash
# From project root — requires MONGODB_URI in server/.env
cd "ContentCreator Project"
node database/export-collections.js
```

Exports are written to `database/exports/*.json`.  
`passwordHash` is automatically redacted from the users export.  
Re-run any time to refresh the local snapshot.

## Security Notes
- `passwordHash` is never returned by any API endpoint
- `loginHistory` is only accessible via the `/api/v1/admin` endpoints (requires `isAdmin: true`)
- Resume files are served only to the owning user or an admin
- Never commit `server/.env` — use `server/.env.example` as the template
