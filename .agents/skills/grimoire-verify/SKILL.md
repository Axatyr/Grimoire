---
name: grimoire-verify
description: >-
  Use this skill after code or dependency changes in Grimoire to verify TypeScript
  compilation, Vite bundling, Prisma Client generation, and frontend linting.
---

# Verify Grimoire Builds

There are no automated unit tests configured yet; verify both packages using their build and lint scripts.

## Commands
From the repository root:
1. **Backend** (TypeScript + Prisma Client generation):
   ```bash
   npm --prefix backend run prisma:generate && npm --prefix backend run build
   ```
2. **Frontend** (TypeScript project build + Vite bundle + oxlint):
   ```bash
   npm --prefix frontend run build && npm --prefix frontend run lint
   ```

## Expected Output
- Both builds exit with code `0` and no TypeScript errors.
- `oxlint` exits with code `0` (existing React hook warnings may be printed; do not introduce new errors).
