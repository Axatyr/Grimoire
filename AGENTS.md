# AGENTS.md — Grimoire

Self-hosted TTRPG campaign manager (D&D 5e). Two independent npm packages at repo root (`backend/`, `frontend/`) plus PostgreSQL 16 via `docker-compose.yml`.

## Stack & Versions
- **Database**: PostgreSQL 16 (`localhost:5432`, Docker service `grimoire-postgres`)
- **Backend** (`backend/`): Express 5.3, TypeScript 7.1 (`NodeNext` ESM), Prisma 7.10 (`@prisma/adapter-pg` + `pg`), Zod 4.6, Socket.IO 4.8, Multer 2.5, JWT, `bcryptjs`, `dotenv` 18
- **Frontend** (`frontend/`): React 19.3, Vite 8.4, TypeScript 7.1, `oxlint` 1.99, `lucide-react`, `socket.io-client` 4.8

## Commands
Run from repo root using `--prefix`:
- Start DB: `docker compose up -d`
- Backend dev: `npm --prefix backend run dev` (port `4000`)
- Backend build: `npm --prefix backend run build` (`tsc && prisma generate`)
- Prisma generate: `npm --prefix backend run prisma:generate`
- Prisma push/migrate: `npm --prefix backend run prisma:push` / `npm --prefix backend run prisma:migrate`
- Frontend dev: `npm --prefix frontend run dev` (port `5173`)
- Frontend build: `npm --prefix frontend run build` (`tsc -b && vite build`)
- Frontend lint: `npm --prefix frontend run lint` (`oxlint`)

## Critical Invariants (Read Before Editing)
1. **Prisma 7**: Do **not** add `url` to `backend/prisma/schema.prisma`. Connection URL lives in `backend/prisma.config.ts`. Always construct `PrismaClient` with `PrismaPg` adapter (`backend/src/db/prisma.ts`). Keep `prisma`, `@prisma/client`, and `@prisma/adapter-pg` on the exact same version.
2. **Zod 4**: Use `ZodObject` (not `AnyZodObject`), `err.issues` (not `err.errors`), and `z.record(z.string(), z.any())` (2 args required).
3. **Backend ESM imports**: `tsconfig.json` uses `NodeNext`. Use `.js` extensions on relative imports in `backend/src/` (e.g. `import { prisma } from '../db/prisma.js'`).
4. **Soft deletes**: Domain models use `deletedAt DateTime?`. Always filter `deletedAt: null` on reads and update `deletedAt: new Date()` on deletes instead of hard-deleting.
5. **Visibility & DM secrets**: Never return `PRIVATE_MASTER` records or secret fields (`secrets`, `stats.dmNotes`, `customProperties[].isSecret === true`) to non-Master users. Reuse `sanitizeEntity` / `sanitizeList` from `backend/src/utils/sanitize.ts`.
6. **Auth**: All API routers except `/api/auth/register`, `/api/auth/login`, and `/api/health` require `authenticate` middleware (Bearer JWT). Socket.IO verifies the same JWT in `io.use`.
7. **Frontend API/Socket**: Use `apiFetch` (`frontend/src/services/api.ts`) and `getSocket` (`frontend/src/services/socket.ts`). Token is stored in `localStorage` under `grimoire_token`.
8. **Keep docs in sync**: After any feature/schema/API/UI/dependency change, update only the affected doc files (`docs/api.md`, `docs/database.md`, `docs/frontend.md`, `docs/architecture.md`, and versions in `AGENTS.md`) before finishing.

## Progressive Disclosure (Read Only What You Need)
- Architecture, auth, RBAC, ports, env vars: `docs/architecture.md`
- REST endpoints & Socket.IO events: `docs/api.md`
- Prisma models, enums & relations: `docs/database.md`
- Frontend contexts, tabs & services: `docs/frontend.md`
- Agent runbooks: `.agents/skills/` (`grimoire-add-entity`, `grimoire-prisma-migration`, `grimoire-verify`)
