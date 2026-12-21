---
name: grimoire-add-entity
description: >-
  Use this skill when adding or modifying a domain entity (CRUD resource) across
  Grimoire's backend (Prisma, Zod, controller, Express route) and frontend (API calls, tab component).
---

# Add or Modify a Grimoire Domain Entity

Follow this sequence to keep schema, RBAC, secret sanitization, and UI aligned.

## Backend
1. **Prisma schema** (`backend/prisma/schema.prisma`):
   - Add/edit model with `id String @id @default(uuid())`, `campaignId`, `createdAt`, `updatedAt`, `deletedAt DateTime?`.
   - Include `visibility Visibility @default(PUBLIC_PLAYERS)` (or `PRIVATE_MASTER` for DM-only entities like `Monster`) and `customProperties Json?` if the entity supports custom key/value secret fields.
   - Run `npm --prefix backend run prisma:generate` (and `prisma:push` / `prisma:migrate` if DB is running).
2. **Controller** (`backend/src/controllers/<entity>.controller.ts`):
   - Import using `.js` extensions (`../db/prisma.js`, `../utils/sanitize.js`, `../utils/params.js`).
   - Define Zod 4 schema (use `z.record(z.string(), z.any())`, `z.nativeEnum(Visibility)`).
   - Compute `const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';`.
   - Filter reads with `deletedAt: null` and `...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {})`.
   - Wrap returned records with `sanitizeEntity(record, isMaster)` or `sanitizeList(records, isMaster)`.
   - Soft-delete with `update({ where: { id }, data: { deletedAt: new Date() } })`.
3. **Route** (`backend/src/routes/<entity>.routes.ts`):
   - Call `router.use(authenticate)`.
   - Use `validate(<entity>Schema)` on `POST` routes.
   - Mount the router in `backend/src/index.ts`.
4. **Search & Recap** (optional):
   - If searchable, include in `backend/src/controllers/search.controller.ts`.

## Frontend
1. Call endpoints via `apiFetch` from `frontend/src/services/api.ts`.
2. Respect `isMaster` from `AuthContext` when showing DM-only controls, `visibility` toggles, or `[🔒 DM]` fields.
3. Reuse `CustomPropertiesEditor` for dynamic key/value fields with `isSecret`.
4. Wire real-time sync through `getSocket()` in `frontend/src/services/socket.ts` if needed.

## Verify & Docs
- Run `npm --prefix backend run build`
- Run `npm --prefix frontend run build && npm --prefix frontend run lint`
- Update the affected docs (`docs/database.md`, `docs/api.md`, `docs/frontend.md`).
