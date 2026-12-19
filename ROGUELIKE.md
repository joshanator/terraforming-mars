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

# Run multi-persona headless playtest career simulation (balance telemetry)
npx tsx scripts/roguelike-playtest.ts --runs 35 --careers 2
```

Standard/multiplayer Terraforming Mars remains accessible via `/new-game` (or the **Classic TM →** link in the roguelike header).

---

## Architecture Overview

| Layer | Paths | Responsibility |
| --- | --- | --- |
| **Shared Domain** | `src/common/roguelike/` | Profile types, leveling (`x·ln(x+1)`), XP curves, Upgrade Tree, Ascension Tree, Card Progress & Upgrades, `RunRelics` (16 Orbital Supply Drop relics), and `RunContracts` (13 tiered mission bounties). Pure ESM, zero server/browser coupling. |
| **Server Engine & API** | `src/server/roguelike/`, `src/server/routes/ApiRoguelike*.ts` | `ProfileManager` (cached O(1) card lookups, atomic/Firestore persistence, run history), `RoguelikeGameSetup` (deterministic seeded RNG, expansion unlocks, Deck Priority bias, safe Mastery dealing), `RunModifiers` (Orbital Supply Drops & live contract progress), `XPCalculator`, `PlaytestAgent`, and REST endpoints. |
| **Core Engine Hooks** | `src/server/Game.ts`, `src/server/Player.ts`, `src/server/SerializedGame.ts`, `src/server/SerializedPlayer.ts` | Minimal hooks delegating to `roguelikeData` & `roguelikeXPSummary` so relics, contracts, seeds, and mid-run modifiers survive DB saves/reloads cleanly. |
| **Client Hub UI** | `src/client/components/roguelike/` | Lazy-loaded `RoguelikeHub` + `RoguelikePlayTab` (Daily/Custom seeds, victory target, active expansions), `UpgradeTreeView`, paginated `RoguelikeCardsTab`, `RoguelikeAscensionTab` (cached Dagre layout), `RoguelikeStatsTab` (Recent Runs log), and `RoguelikeCardUpgradeQueue`. |

---

## Completed in Revamp Phases 1–4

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
- [x] **Cloud Hosting & Multi-Device Sync (Phase 3)**:
  - Live at **`https://tm-roguelike.cloud.run`** (Google Cloud Run `us-west2` + Firestore Enterprise `tm-roguelike-db` + Firebase Google Sign-In).
- [x] **Gameplay Loop & Data-Driven Balance (Phase 4)**:
  - **Orbital Supply Drops**: 16 category-diverse mid-run relics offered as a 1-of-3 `OrOptions` boon at Generations 3, 6, and 9, displayed live in the in-run HUD.
  - **Mission Contracts**: 13 tiered per-run bounties (3 rolled per run, live progress in HUD) + incremental terraforming step XP (`+2 XP` per parameter step) so early runs always feel rewarding.
  - **Deterministic Seeded Runs & Daily Mars Seed**: Reproducible board, deck, contracts, and supply drops via custom seed or one-click Daily Seed (`YYYY-MM-DD`).
  - **Run History**: Persists the last 25 runs (date, board, corp, result, VP, gens, contracts, relics, XP, seed) in `RoguelikeStatsTab`.
  - **Upstream Expansion Unlocks**: Added **Turmoil** (*Political Mandate*), **Ares** (*Hazardous Frontier*), and **Pathfinders** (*Planetary Tracks*) to the Ascension tree alongside Venus, Colonies, and The Moon.
  - **Agent Playtest Balance Tuning**: Headless multi-persona simulations (`terraformer`, `balanced`, `engine`, 0 stalls across 600+ games) surfaced and fixed the Level-0 onboarding cliff (`ROGUELIKE_BASE_TR` 5→10, `ROGUELIKE_BASE_GENERATIONS` 8→10, `ROGUELIKE_BASE_STARTING_CARDS` 5→7, `ROGUELIKE_WIN_TR` = 45, `generation_1..4` costs 6/11/17/24→3/5/8/12, Amazonis TR-mode generation parity, and relic balance). Win rate ramped from **0% → 17.6% overall** (5.9% early → 46.9% late pre-ascension) with Level 6 reached around Run 6–7 and first Ascension around Run 16–20.
- [x] **Harder Roguelike Curve, Random Events & Mars Defense (Phase 5)**:
  - **Zero-Win Early Difficulty & Ascension Scaling**: Tuned `ROGUELIKE_BASE_TR` to `8` and `ROGUELIKE_WIN_TR` to `49` so fresh/early profiles (`L0–L10`) have a **0% win rate** and winning requires both Upgrade Tree progression and permanent Ascension power. Added **Terraforming Legacy I–V** (`+2 Starting TR` per rank), **Orbital Industry I–III** (`+2 M€ production` per rank), **Defense Veterans I–II** (`+5% event chance / +15% event rewards`), and a more accessible **Extended Mandate I–II** (`5 / 12 AP`).
  - **Random Events & Mars Defense Space Invaders**: Added a per-generation Random Events system (`RunEvents.ts`, `RunModifiers.ts`, `ApiRoguelikeEvent.ts`) starting at a low **6% base chance** (Gen 2+), upgradeable via **Orbital Radar Array I–IV** (`+5%` each) and **Salvage Logistics I–III** (`+15%` rewards each) in the Upgrade Tree plus **Defense Veterans** in the Ascension Tree. Launching **Mars Defense** opens a pixel-art canvas Space Invaders minigame (`MarsDefenseGame.vue`) with Martian domes, destructible shields, 3 invader classes, bonus UFOs, Web Audio chiptune SFX, keyboard + mobile touch controls, and 5 score-to-salvage reward tiers (M€, Steel, Titanium, Plants, and +1 TR at 3,000+ pts).
  - **Debug Mode Toggle**: Added a persisted Debug Mode toggle in both `RoguelikePlayTab` and the in-run `PlayerHome` HUD that forces 100% auto-triggering (from Gen 1) and exposes an instant **Trigger Mars Defense** button.

---

## Tracked Roadmap ("Next Up")

### 1. Hosted Multi-Device Access & Persistence
- [x] **Database-backed profiles & games**: Added `FirestoreProfileStore` and `FirestoreDatabase` (`IDatabase`) activated via `FIRESTORE_DATABASE_ID` so roguelike profiles, active runs, and game history survive Cloud Run cold starts and redeploys cleanly.
- [x] **User authentication & profile isolation**: Added Firebase Auth Google Sign-In (`src/client/utils/firebaseAuth.ts`) + stateless RS256 Bearer verification (`FirebaseAuthVerifier.ts`), per-user `ownerUid` isolation, `activeRun` cross-device resume banners, and strict server-authoritative `firestore.rules`.
- [x] **Live deployment**: Packaged with `Procfile` + `.gcloudignore` and deployed to **Google Cloud Run** (`us-west2`) with automatic HTTPS at `https://tm-roguelike.cloud.run`.

### 2. Cross-Device UI Scaling (Desktop / Tablet / Phone)
- [ ] **Responsive viewport**: Replace fixed `width=1260` in `assets/index.html` with `width=device-width, initial-scale=1` plus adaptive CSS scale containers for the Mars hex board and card rows.
- [ ] **Touch-friendly Ascension Tree**: Add pointer/touch drag-pan, pinch-to-zoom, zoom `+/-` & Fit-to-View controls, and dynamic node heights in `AscensionTreeView.vue` so edges never clip over tall nodes.
- [ ] **Non-overlapping Card Overlays**: Reposition roguelike progress badges and bonus chips in `Card.vue` so they never cover top-right tag icons or bottom VP/effect text.
- [ ] **Compact Mobile HUD**: Responsive in-run roguelike banner in `PlayerHome.vue` (collapsible summary pill on narrow screens).

### 3. Upstream Feature Integration & Core Roguelike Gameplay Loop
- [x] **Mid-Run Relics & Draft Boons**: 16 Orbital Supply Drop relics offered 1-of-3 at Generations 3, 6, and 9 (`RunRelics.ts`, `RunModifiers.ts`).
- [x] **Run Contracts / Bounties**: 13 tiered per-run mission contracts (3 rolled per run) tracked live in the HUD and granting bonus base XP (`RunContracts.ts`, `XPCalculator.ts`).
- [x] **New Expansion Unlocks**: Added Ascension unlocks for **Turmoil**, **Ares**, and **Pathfinders** alongside Moon, Venus, and Colonies (with CEO / Underworld / Delta Project still available for future tiers).
- [x] **Run History & Daily / Seeded Runs**: Persists last 25 runs in `RoguelikeStatsTab` and supports deterministic Daily Mars Seeds & custom challenge seeds (`createDeterministicRoguelikeRng`).
- [ ] **Rival / Boss Runs (Upstream Automa / MarsBot)**: Integrate upstream's `src/server/automa/MarsBot` as unlockable Boss / Rival encounters in the Ascension tree with scaling corporations and bonus Ascension Points.

### 4. Automated Agent Playtesting & Balance Iteration Loop
- [x] **Headless Solo Simulation Driver**: `scripts/roguelike-playtest.ts` + `src/server/roguelike/PlaytestAgent.ts` runs full multi-persona roguelike careers directly against the `Game` engine with zero stalls.
- [x] **Agent State & Action Adapter**: Handles all `PlayerInput` types (`SelectInitialCards`, `OrOptions`, `SelectCard`, `SelectSpace`, `SelectPayment`, `SelectProjectCardToPlay`, `SelectProductionToLose`, etc.) across `terraformer`, `balanced`, and `engine` personas.
- [x] **Balance Telemetry Scorecard**: Outputs win rate, AvgTR, AvgVP, AvgXP, level brackets, board parity, contract completion, and relic pick/win telemetry per career sweep.
- [x] **Iterative Tuning Loop**: Completed 3 playtest-driven balance passes resolving onboarding, board parity, and relic balance.
