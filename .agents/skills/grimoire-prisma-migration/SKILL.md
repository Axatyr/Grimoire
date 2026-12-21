---
name: grimoire-prisma-migration
description: >-
  Use this skill when modifying backend/prisma/schema.prisma, regenerating Prisma Client,
  or pushing/migrating the PostgreSQL schema in Grimoire (Prisma 7 setup).
---

# Prisma 7 Workflow for Grimoire

Grimoire uses **Prisma 7.10** with `backend/prisma.config.ts` and the `@prisma/adapter-pg` driver adapter.

## Rules
- Never put `url = env("DATABASE_URL")` inside `backend/prisma/schema.prisma`.
- Connection configuration lives in `backend/prisma.config.ts`.
- Keep `prisma`, `@prisma/client`, and `@prisma/adapter-pg` pinned to the exact same version.

## Steps
1. Edit `backend/prisma/schema.prisma`.
2. Ensure PostgreSQL is running (for `push`/`migrate`):
   `docker compose up -d`
3. Regenerate client types:
   `npm --prefix backend run prisma:generate`
4. Sync database schema:
   - Rapid dev sync: `npm --prefix backend run prisma:push`
   - Versioned migration: `npm --prefix backend run prisma:migrate`
5. Verify TypeScript compilation + client generation:
   `npm --prefix backend run build`
