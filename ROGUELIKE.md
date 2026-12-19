# Terraforming Mars — Roguelike Edition

A solo roguelike meta-progression fork of [`terraforming-mars/terraforming-mars`](https://github.com/terraforming-mars/terraforming-mars).

Players build persistent profiles across solo runs—earning curved XP from VP, cards played, tiles placed, and maxed global parameters, unlocking a multi-branch **Upgrade Tree**, leveling up and customizing individual cards (**Cost Reduction**, **Starting Cash**, **Deck Priority**, **Free Deck Purchase**, **Mastery**, **Permanent Bans**), and prestiging into a 15-branch **Ascension Tree** that unlocks expansions and risk-reward difficulty multipliers.

---

## Development Quick Start

Upstream migrated from Webpack/Mochapack to **Vite + Vitest**:

```bash
npm install
npm run dev                  # Starts Node server (:8080) + Vite HMR (:5173)
npm run build                # Full production build (static JSON + server tsc + Vite client)
npm run lint                 # ESLint + i18n audit + vue-tsc + stylelint
npm run test:client          # Vitest client component tests

# Run roguelike server + integration tests
npx mocha --import=tsx --require tests/testing/setup.ts "tests/roguelike/*.spec.ts"
```

Standard/multiplayer Terraforming Mars remains accessible via `/new-game` (or the **Classic TM →** link in the roguelike header).

---

## Architecture Overview

| Layer | Paths | Responsibility |
| --- | --- | --- |
| **Shared Domain** | `src/common/roguelike/` | Profile types, leveling (`x·ln(x+1)`), XP curves, Upgrade Tree, Ascension Tree, Card Progress & Upgrades. Pure ESM, zero server/browser coupling. |
| **Server Engine & API** | `src/server/roguelike/`, `src/server/routes/ApiRoguelike*.ts` | `ProfileManager` (cached O(1) card lookups, atomic persistence, path-traversal guards), `RoguelikeGameSetup` (run options, Deck Priority bias, safe Mastery dealing), `XPCalculator`, and REST endpoints. |
| **Core Engine Hooks** | `src/server/Game.ts`, `src/server/Player.ts`, `src/server/SerializedGame.ts`, `src/server/SerializedPlayer.ts` | Minimal hooks delegating to `roguelikeData` & `roguelikeXPSummary` so mid-run modifiers survive DB saves/reloads cleanly. |
| **Client Hub UI** | `src/client/components/roguelike/` | Lazy-loaded `RoguelikeHub` + `RoguelikePlayTab`, `UpgradeTreeView`, paginated `RoguelikeCardsTab`, `RoguelikeAscensionTab` (cached Dagre layout), `RoguelikeStatsTab`, and `RoguelikeCardUpgradeQueue`. |

---

## Completed in Revamp Phase 1 & 2

- [x] **Upstream Sync (+955 commits)**: Merged `terraforming-mars/terraforming-mars` through Dec 2026 (Vite, Vitest, Mocha 12, `expansions` record, Automa/MarsBot engine, Amazonis Planitia, Delta Project, Extra module, Custom Milestones & Awards, mobile/touch UI improvements, Google & Discord OAuth).
- [x] **Refactor & Lag Removal**:
  - Extracted 1,000+ lines of roguelike UI out of `App.vue` into lazy-loaded `RoguelikeHub.vue` and sub-tabs.
  - Paginated the Cards tab (24 cards/page + lazy banned section) and eliminated duplicate upgrade templates & inline style blobs.
  - Cached static Dagre layout in `AscensionFlowGraph.ts`.
  - Replaced repeated hot-loop `newCard()` instantiations and linear scans in `ProfileManager` with O(1) card metadata & per-profile progress caches.
  - Replaced 27× tree scans in `calculateUpgradeBonuses` with a single O(N) pass and removed CommonJS `require()` from `src/common/roguelike/`.
  - Removed unused `@vue-flow/*` dependencies from `package.json`.
  - Switched `RoguelikeCardInfo` to Vue `shallowRef` (fixing missed badges on initial mount and removing `deep: true` watchers).
- [x] **Bug, Security & Serialization Fixes**:
  - Fixed infinite-XP `/api/roguelike/abort` exploit (`Phase.END` guard + `saveGame`) and prevented aborted runs from counting as wins.
  - Wired up `Deck Priority` weighted draw-pile biasing and made `Mastery` work safely across Project, Corporation, and Prelude decks without deck-wiping crashes.
  - Persisted `player.roguelikeData` and `game.roguelikeXPSummary` in `SerializedPlayer`/`SerializedGame`.
  - Fixed prelude ban filtering, starting hand buy cap (>10 cards), starting M€ budget validation, 4th wildcard ban slot UI, `0/0 wins` profile list bug, dangling `asc_archivist` prerequisite on `Master Blueprint I`, `fastestWin` tracking, and path-traversal hardening in `ProfileManager`.

---

## Tracked Roadmap ("Next Up")

### 1. Hosted Multi-Device Access & Persistence
- [x] **Database-backed profiles & games**: Added `FirestoreProfileStore` and `FirestoreDatabase` (`IDatabase`) activated via `FIRESTORE_DATABASE_ID` so roguelike profiles, active runs, and game history survive Cloud Run cold starts and redeploys cleanly.
- [x] **User authentication & profile isolation**: Added Firebase Auth Google Sign-In (`src/client/utils/firebaseAuth.ts`) + stateless RS256 Bearer verification (`FirebaseAuthVerifier.ts`), per-user `ownerUid` isolation, `activeRun` cross-device resume banners, and strict server-authoritative `firestore.rules`.
- [x] **Live deployment**: Packaged with `Procfile` + `.gcloudignore` and deployed to **Google Cloud Run** (`us-west2`) with automatic HTTPS.

### 2. Cross-Device UI Scaling (Desktop / Tablet / Phone)
- [ ] **Responsive viewport**: Replace fixed `width=1260` in `assets/index.html` with `width=device-width, initial-scale=1` plus adaptive CSS scale containers for the Mars hex board and card rows.
- [ ] **Touch-friendly Ascension Tree**: Add pointer/touch drag-pan, pinch-to-zoom, zoom `+/-` & Fit-to-View controls, and dynamic node heights in `AscensionTreeView.vue` so edges never clip over tall nodes.
- [ ] **Non-overlapping Card Overlays**: Reposition roguelike progress badges and bonus chips in `Card.vue` so they never cover top-right tag icons or bottom VP/effect text.
- [ ] **Compact Mobile HUD**: Responsive in-run roguelike banner in `PlayerHome.vue` (collapsible summary pill on narrow screens).

### 3. Upstream Feature Integration & Core Roguelike Gameplay Loop
- [ ] **Mid-Run Relics & Draft Boons**: Offer a 1-of-3 temporary run relic at Gen 3 and Gen 6 (or on global parameter milestones) so every run develops a unique build identity.
- [ ] **Rival / Boss Runs (Upstream Automa / MarsBot)**: Integrate upstream's `src/server/automa/MarsBot` as unlockable Boss / Rival encounters in the Ascension tree with scaling corporations and bonus Ascension Points.
- [ ] **Run Contracts / Bounties (Upstream Custom Milestones)**: Roll 2–3 random milestones per run that award bonus XP, mid-run resources, or card-upgrade tokens upon completion.
- [ ] **Mega-Mars & New Expansion Unlocks**: Add Ascension unlocks for **Amazonis Planitia** (endurance board with higher global parameter maximums), **Delta Project**, **Extra** (Dutch Open), **Turmoil**, **Ares**, **Pathfinders**, **CEO**, and **Underworld**.
- [ ] **Run History & Daily / Seeded Runs**: Persist run logs (board, corp, final VP, generations, XP, modifiers) and add deterministic seeded runs for fair build comparisons.

### 4. Automated Agent Playtesting & Balance Iteration Loop
- [ ] **Headless Solo Simulation Driver**: Build a CLI runner executing full roguelike games directly against the `Game` engine (hundreds of runs/minute without browser overhead) + an optional HTTP client mode for end-to-end testing.
- [ ] **Agent State & Action Adapter**: Serialize each `PlayerInput` (`SelectInitialCards`, `OrOptions`, `SelectCard`, `SelectSpace`, etc.) alongside compact economy/board telemetry so both fast heuristic bots (Monte Carlo balance sweeps) and LLM agents (qualitative playtesting & strategy discovery) can play legal turns cleanly.
- [ ] **Balance Telemetry Scorecard**: Output structured reports per career simulation (Level 0 → Ascension 3+): win rate by tier, generation distribution, XP/run curve, pick/win rates per upgrade & card upgrade, and detected dead/overpowered nodes.
- [ ] **Iterative Tuning Loop**: Use simulation + agent playtest feedback to tune early-game onboarding (Gen 8 / 5 TR cliff), late-game multiplier ceilings, card upgrade costs, and new relic/boss mechanics.
