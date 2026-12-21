# Frontend Reference — Grimoire

Entry point: `frontend/src/main.tsx` → `App.tsx`. Built with React 19.3, Vite 8.4, TypeScript 7.1, and `oxlint`.

## Core Modules
- **Services**:
  - `src/services/api.ts`: `BACKEND_URL`, `apiFetch<T>(endpoint, options)` — automatically attaches `Authorization: Bearer <grimoire_token>` and skips `Content-Type` for `FormData` bodies.
  - `src/services/socket.ts`: `getSocket()` (singleton authenticated with `grimoire_token`), `disconnectSocket()`.
- **Context**:
  - `src/context/AuthContext.tsx`: Auth state, login/logout, current user & role (`isMaster`).
  - `src/context/CampaignContext.tsx`: Active campaign list/selection, joins/leaves Socket.IO campaign room, tracks incoming live handouts (`handout_received`).
- **Types & Utils**:
  - `src/types/character.ts`: Character/NPC TypeScript interfaces.
  - `src/utils/dnd5e.ts`: D&D 5e helper utilities.

## Components (`frontend/src/components/`)
- **Shell & Auth**: `Navbar.tsx`, `AuthModal.tsx`, `GlobalSearch.tsx`
- **Campaign Tabs**:
  - `CharactersTab.tsx` (PCs & NPCs)
  - `MonstersTab.tsx` (bestiary)
  - `InventoryTab.tsx` (items, DM stash, party transfers, `loot_updated` sync)
  - `LocationsTab.tsx` (hierarchical atlas with stacked expandable detail cards + back navigation, clickable parent/children, POIs, custom properties, and expandable direct Character/Monster/Item/Quest links)
  - `QuestsTab.tsx` (quests)
  - `StoryTree.tsx` (visual branching story graph)
  - `EventsTab.tsx` (campaign timeline events, visibility, live share)
  - `LogsTab.tsx` (session logs)
  - `NotesTab.tsx` (notes)
- **Shared UI & Realtime**:
  - `CustomPropertiesEditor.tsx` (key/value pairs with `isSecret` flag)
  - `ShareModal.tsx` (broadcast handout to all or a specific player)
  - `HandoutBroadcastModal.tsx` (displays received live handouts)

## Verification
- `npm --prefix frontend run build` (`tsc -b && vite build`)
- `npm --prefix frontend run lint` (`oxlint`)
