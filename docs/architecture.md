# Architecture — Grimoire

## Repository Layout
```text
Grimoire/
├── AGENTS.md                  # Always-on concise agent rules & invariants
├── .agents/skills/            # On-demand agent runbooks (progressive disclosure)
├── docs/                      # Detailed project & AI reference documentation
├── docker-compose.yml         # PostgreSQL 16 (container: grimoire-postgres)
├── plan/                      # Historical implementation plans & fix notes
├── backend/
│   ├── prisma/schema.prisma   # Data model (no datasource url — see prisma.config.ts)
│   ├── prisma.config.ts       # Prisma 7 CLI config (DATABASE_URL)
│   └── src/
│       ├── config/index.ts    # dotenv loader & runtime config
│       ├── db/prisma.ts       # PrismaClient + PrismaPg adapter
│       ├── middleware/        # auth.ts (JWT/RBAC), validate.ts (Zod 4), errorHandler.ts
│       ├── realtime/          # socketHandler.ts (Socket.IO auth, rooms, broadcasts)
│       ├── utils/             # sanitize.ts (DM secret stripping), params.ts
│       ├── controllers/       # One controller per domain resource
│       ├── routes/            # Express 5 routers mounted in index.ts
│       └── index.ts           # HTTP server, CORS, static /uploads, Socket.IO, routes
└── frontend/
    └── src/
        ├── context/           # AuthContext.tsx, CampaignContext.tsx
        ├── services/          # api.ts (apiFetch), socket.ts (getSocket)
        ├── components/        # Tabs, modals, StoryTree, GlobalSearch, Navbar
        ├── types/             # character.ts
        └── utils/             # dnd5e.ts
```

## Ports & Services
| Service | Default | Notes |
| --- | --- | --- |
| PostgreSQL 16 | `localhost:5432` | DB `grimoire_db`, user `grimoire` (`docker-compose.yml`) |
| Backend API & WS | `http://localhost:4000` | Binds `0.0.0.0`; static uploads at `/uploads` |
| Frontend (Vite) | `http://localhost:5173` | Connects to `<window.location.hostname>:4000` by default |

## Environment Variables
### Backend (`backend/.env`)
- `PORT` (default `4000`)
- `NODE_ENV` (`development` enables Prisma warnings & error stacks)
- `JWT_SECRET` (fallback dev secret in `config/index.ts` — override in production)
- `DATABASE_URL` (PostgreSQL connection string; used by both `prisma.config.ts` and `PrismaPg`)
- `CLIENT_URL` (default `http://localhost:5173`)
- `UPLOAD_DIR` (default `backend/uploads`, created automatically on startup)

### Frontend (`frontend/.env`, optional)
- `VITE_API_URL` (default `http://<hostname>:4000/api`)
- `VITE_SOCKET_URL` (default `http://<hostname>:4000`)

## Auth, RBAC & Secret Sanitization
- **JWT**: Returned by `/api/auth/register` and `/api/auth/login`. Sent as `Authorization: Bearer <token>` on REST calls and `handshake.auth.token` on Socket.IO. Stored in `localStorage` as `grimoire_token`.
- **Roles**: `MASTER`, `PLAYER`, `ADMIN` (`isMaster` checks `role === 'MASTER' || role === 'ADMIN'`).
- **Visibility**: `PRIVATE_MASTER`, `PUBLIC_PLAYERS`, `ASSIGNED_ONLY`. Non-master queries filter out private records.
- **Field sanitization** (`backend/src/utils/sanitize.ts`): For non-master callers, `sanitizeEntity` / `sanitizeList`:
  - Filters `customProperties` to remove entries with `isSecret: true`.
  - Deletes `secrets` (e.g. NPC secrets).
  - Deletes `stats.dmNotes`.

## File Uploads
- Handled by Multer 2 disk storage in `backend/src/controllers/image.controller.ts`.
- Accepts `image/*` MIME types only, max `10 MB`, stored in `config.uploadDir`, served from `/uploads/<filename>`.
