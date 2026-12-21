# API & Realtime Reference — Grimoire

All REST routes are mounted under `/api` in `backend/src/index.ts`.
Except where noted as **Public**, every endpoint requires `Authorization: Bearer <token>`.

## Health Check
- `GET /api/health` (**Public**) — Returns `{ status: 'ok', timestamp, service }`.

## Auth (`/api/auth`)
- `POST /api/auth/register` (**Public**, Zod) — Register user.
- `POST /api/auth/login` (**Public**, Zod) — Authenticate and return JWT.
- `GET /api/auth/me` — Current authenticated user.

## Campaigns (`/api/campaigns`)
- `GET /api/campaigns` — User's campaigns.
- `GET /api/campaigns/available` — Campaigns available to join.
- `POST /api/campaigns` (**Role: `MASTER` | `ADMIN`**, Zod) — Create campaign.
- `POST /api/campaigns/join` — Join a campaign.
- `GET /api/campaigns/:id` — Campaign details.
- `PUT /api/campaigns/:id` — Update campaign.
- `DELETE /api/campaigns/:id` — Soft-delete campaign.
- `POST /api/campaigns/:id/members` — Add member.

## Characters & NPCs (`/api/characters`)
- `GET /api/characters?campaignId=` — List characters/NPCs.
- `POST /api/characters` (Zod) — Create character/NPC.
- `GET /api/characters/:id` — Get by ID.
- `PUT /api/characters/:id` — Update.
- `DELETE /api/characters/:id` — Soft-delete.

## Monsters (`/api/monsters`)
- `GET /api/monsters?campaignId=` — List monsters (default visibility `PRIVATE_MASTER`).
- `POST /api/monsters` (Zod) — Create monster.
- `GET /api/monsters/:id` — Get by ID.
- `PUT /api/monsters/:id` — Update.
- `DELETE /api/monsters/:id` — Soft-delete.

## Items & Loot (`/api/items`)
- `GET /api/items?campaignId=&characterId=&lootGroup=` — List items.
- `POST /api/items` (Zod) — Create item.
- `POST /api/items/batch-reveal` (Zod) — Reveal a loot group or item IDs.
- `GET /api/items/:id` — Get by ID.
- `PUT /api/items/:id` — Update.
- `DELETE /api/items/:id` — Soft-delete.
- `POST /api/items/:id/transfer` (Zod) — Transfer to `targetCharacterId` (or `null` to unassign).

## Locations (`/api/locations`)
- `GET /api/locations?campaignId=` — List hierarchical locations with hydrated `linkedCharacters`, `linkedMonsters`, `linkedItems`, `characters` (merged & deduped), `quests`, and `entityLinks`.
- `POST /api/locations` (Zod) — Create location (`pointsOfInterest`, `customProperties`, optional `links: [{ entityType: 'CHARACTER' | 'MONSTER' | 'ITEM', entityId }]`).
- `GET /api/locations/:id` — Get full hydrated location details (including `parent`, `children`, `quests`, linked entities).
- `PUT /api/locations/:id` — Update location and optionally replace `links` (validates `parentId !== id`).
- `DELETE /api/locations/:id` — Soft-delete (unlinks children, returns `unlinkedCount`).

## Quests (`/api/quests`)
- `GET /api/quests?campaignId=` — List quests.
- `POST /api/quests` (Zod) — Create quest.
- `GET /api/quests/:id` — Get by ID.
- `PUT /api/quests/:id` — Update.
- `DELETE /api/quests/:id` — Soft-delete.

## Story Tree (`/api/story`)
- `GET /api/story/campaign/:campaignId` — Nodes and edges for campaign.
- `POST /api/story/nodes` (Zod) — Create node.
- `PUT /api/story/nodes/:id` — Update node.
- `DELETE /api/story/nodes/:id` — Soft-delete node.
- `POST /api/story/edges` (Zod) — Create edge.
- `DELETE /api/story/edges/:id` — Delete edge.
- `GET /api/story/campaign/:campaignId/recap` — Session recap from story graph.

## Notes (`/api/notes`)
- `GET /api/notes?campaignId=` — List notes.
- `POST /api/notes` (Zod) — Create note.
- `GET /api/notes/:id` — Get by ID.
- `PUT /api/notes/:id` — Update.
- `DELETE /api/notes/:id` — Soft-delete.

## Events (`/api/events`)
- `GET /api/events?campaignId=` — List timeline events (filters `PRIVATE_MASTER` for non-masters).
- `POST /api/events` (Zod) — Create event.
- `GET /api/events/:id` — Get by ID.
- `PUT /api/events/:id` — Update.
- `DELETE /api/events/:id` — Soft-delete.

## Logs (`/api/logs`)
- `GET /api/logs?campaignId=` — List session logs.
- `POST /api/logs` (Zod) — Create session log.
- `GET /api/logs/:id` — Get by ID.
- `PUT /api/logs/:id` — Update.
- `DELETE /api/logs/:id` — Soft-delete.

## Tags (`/api/tags`)
- `GET /api/tags?campaignId=` — List campaign tags.
- `POST /api/tags` (Zod) — Upsert tag (`campaignId`, `name`).
- `DELETE /api/tags/:id` — Delete tag.

## Images (`/api/images`)
- `GET /api/images?campaignId=` — List images.
- `POST /api/images/upload` (`multipart/form-data`, field `image`) — Upload local image (max 10 MB).
- `POST /api/images/external` (Zod) — Register external image URL.
- `DELETE /api/images/:id` — Soft-delete image.

## Search (`/api/search`)
- `GET /api/search?q=&campaignId=` — Global cross-entity search.

---

## Socket.IO Events (`backend/src/realtime/socketHandler.ts`)
- **Auth**: JWT via `socket.handshake.auth.token` or `Authorization: Bearer <token>`.
- **Rooms**: Auto-joins `user:<userId>`; campaign rooms `campaign:<campaignId>`.

| Client → Server | Payload | Server Broadcast |
| --- | --- | --- |
| `join_campaign` | `campaignId: string` | Joins `campaign:<campaignId>` |
| `leave_campaign` | `campaignId: string` | Leaves `campaign:<campaignId>` |
| `live_broadcast` (`MASTER`/`ADMIN` only) | `{ campaignId, targetUserId?, targetUsername?, type, payload }` | `handout_received` → target user (+ echo to sender) or campaign room |
| `loot_transferred` | `{ campaignId, itemId?, targetCharacterId?, itemName?, groupName? }` | `loot_updated` → `campaign:<campaignId>` |
| `story_node_progressed` | `{ campaignId, nodeId, status }` | `story_progress_sync` → `campaign:<campaignId>` |

## Error Format (`backend/src/middleware/errorHandler.ts`)
- Zod validation failure (`400`): `{ error: 'Validation error', details: [{ path, message }] }`.
- Other errors (`err.status || err.statusCode || 500`): `{ error: message }` (includes `stack` in `development`).
