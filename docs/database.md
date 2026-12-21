# Database Reference — Grimoire (Prisma 7)

Source of truth: `backend/prisma/schema.prisma` + `backend/prisma.config.ts`.

## Prisma 7 Setup
- `schema.prisma` defines `generator client` (`prisma-client-js`) and `datasource db { provider = "postgresql" }` **without** a `url` field.
- `backend/prisma.config.ts` loads `dotenv/config` and passes `datasource.url = env('DATABASE_URL')`.
- `backend/src/db/prisma.ts` instantiates `PrismaClient` using `PrismaPg` (`@prisma/adapter-pg`).

## Enums
- `Role`: `MASTER` | `PLAYER` | `ADMIN`
- `Visibility`: `PRIVATE_MASTER` | `PUBLIC_PLAYERS` | `ASSIGNED_ONLY`
- `QuestStatus`: `DRAFT` | `ACTIVE` | `COMPLETED` | `FAILED`
- `StoryNodeStatus`: `PLANNED` | `IN_PROGRESS` | `REACHED` | `SKIPPED` | `ALTERED`
- `ImageSourceType`: `UPLOADED` | `EXTERNAL_URL`

## Models Summary
Most domain models use UUID primary keys, `campaignId` (cascading FK to `Campaign`), `createdAt`, `updatedAt`, and soft-delete `deletedAt DateTime?`.

| Model | Purpose | Key Relations / Fields |
| --- | --- | --- |
| `User` | Account & role | `username` (unique), `email?` (unique), `passwordHash`, `role` (default `PLAYER`) |
| `Campaign` | TTRPG campaign | `masterId` → `User`, `system` (default `"D&D 5e"`), owns all campaign entities |
| `CampaignMember` | User membership | `@@unique([campaignId, userId])`, `role` |
| `Character` | PCs & NPCs (`isNpc`) | `userId?`, `locationId?`, `secrets?`, `stats Json?`, `customProperties Json?`, `visibility` (default `PUBLIC_PLAYERS`) |
| `Monster` | Bestiary entries | `cr?`, `type?`, `hp`, `ac`, `stats Json?`, `actions Json?`, `customProperties Json?`, `visibility` (default `PRIVATE_MASTER`) |
| `Item` | Inventory & loot | `lootGroup?`, `assignedCharacterId?` → `Character`, `properties Json?`, `customProperties Json?`, `visibility` |
| `Location` | Hierarchical atlas | Self-relation `parentId?` → `Location` (`onDelete: SetNull`), `pointsOfInterest Json?`, `mapImageUrl?`, `entityLinks` |
| `LocationEntityLink` | Location → entity direct ref | `locationId`, `entityType` (`CHARACTER`, `MONSTER`, `ITEM`), `entityId` (`@@unique([locationId, entityType, entityId])`) — does not auto-sync with StoryPath |
| `Quest` | Quests | `status` (`QuestStatus`), `rewards Json?`, `linkedNpcId?`, `linkedLocationId?` |
| `Event` | Timeline events | `dateInGame?`, `realDate?`, `importance?`, `customProperties Json?` |
| `StoryNode` | Story tree node | `status` (`StoryNodeStatus`), `positionX?`, `positionY?`, `outgoing`/`incoming` edges, `links` |
| `StoryEdge` | Story tree branch | `fromNodeId`, `toNodeId`, `choiceLabel?`, `condition?` |
| `StoryNodeLink` | Node → entity link | `entityType` (`NPC`, `MONSTER`, `ITEM`, `LOCATION`, `QUEST`), `entityId` |
| `Note` | Session/DM notes | `authorId` → `User`, `isPublic`, `sessionDate?`, `customProperties Json?` |
| `Log` | Campaign logs | `authorId` → `User`, `sessionDate?` |
| `Image` | Uploaded/URL assets | `sourceType` (`ImageSourceType`), `url`, `mimeType?`, `size?` |
| `Tag` | Campaign tags | `@@unique([campaignId, name])` |
