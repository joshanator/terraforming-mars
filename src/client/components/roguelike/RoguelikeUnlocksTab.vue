<template>
  <div class="rl-unlocks">
    <div class="rl-unlocks__header">
      <div>
        <h3 class="rl-unlocks__title">Hidden Content &amp; Unlocks Codex</h3>
        <p class="rl-unlocks__subtitle">
          Track every Blueprint Card, Orbital Relic, Secret Minigame Event, Mission Contract, and Expansion Module.
          Locked entries stay shadowed until discovered!
        </p>
      </div>
      <div class="rl-unlocks__header-right">
        <div class="rl-unlocks__progress-box">
          <div class="rl-unlocks__progress-text">
            <strong>{{ unlockedTotalCount }}</strong> / {{ totalUnlockablesCount }} discovered ({{ completionPercent }}%)
          </div>
          <div class="rl-unlocks__progress-bar">
            <div class="rl-unlocks__progress-fill" :style="{width: completionPercent + '%'}"></div>
          </div>
        </div>
        <label
          class="rl-unlocks__debug-toggle"
          title="Reveal all shadowed hidden content without unlocking (synced with Debug Mode)"
        >
          <input v-model="debugRevealAll" type="checkbox" @change="persistDebugToggle">
          <span>🐛 Debug Reveal All</span>
        </label>
      </div>
    </div>

    <!-- 1. Custom Blueprint Cards -->
    <section class="rl-unlocks__section">
      <div class="rl-unlocks__section-head">
        <h4 class="rl-unlocks__section-title">
          🃏 Blueprint Relic Cards ({{ unlockedCustomCardsCount }} / {{ customBlueprintCards.length }})
        </h4>
        <span class="rl-unlocks__section-note">
          Unlocked permanently via the Ascension Tree or for an entire Ascension via Blueprint Relics.
        </span>
      </div>
      <div class="rl-unlocks__cards-grid">
        <div
          v-for="entry in customBlueprintCards"
          :key="entry.cardName"
          class="rl-unlocks__card-slot"
          :class="[
            'rl-unlocks__card-slot--' + entry.rarity,
            {'rl-unlocks__card-slot--locked': !entry.revealed},
          ]"
        >
          <template v-if="entry.revealed">
            <div class="rl-unlocks__card-preview">
              <Card :card="{name: entry.cardName}" :roguelike-info="entry.cardInfo" />
            </div>
            <div class="rl-unlocks__card-footer">
              <span class="rl-unlocks__status-pill" :class="'rl-unlocks__status-pill--' + entry.statusKind">
                {{ entry.statusLabel }}
              </span>
              <span class="rl-unlocks__rarity-pill" :class="'rl-unlocks__rarity-pill--' + entry.rarity">
                {{ rarityLabel(entry.rarity) }}
              </span>
            </div>
          </template>
          <template v-else>
            <div class="rl-unlocks__mystery-card" :class="'rl-unlocks__mystery-card--' + entry.rarity">
              <span class="rl-unlocks__rarity-pill" :class="'rl-unlocks__rarity-pill--' + entry.rarity">
                {{ rarityLabel(entry.rarity) }}
              </span>
              <div class="rl-unlocks__mystery-glyph">?</div>
              <div class="rl-unlocks__mystery-name">??? Blueprint Card</div>
              <div class="rl-unlocks__mystery-hint">
                Find its {{ rarityLabel(entry.rarity) }} Blueprint Relic or unlock in Ascension Tree
              </div>
            </div>
          </template>
        </div>
      </div>
    </section>

    <!-- 2. Secret Random Events / Minigames -->
    <section class="rl-unlocks__section">
      <div class="rl-unlocks__section-head">
        <h4 class="rl-unlocks__section-title">
          👾 Secret Minigame Events ({{ unlockedEventsCount }} / {{ eventEntries.length }})
        </h4>
        <span class="rl-unlocks__section-note">
          Rare arcade encounters triggered between generations (boosted by Luck &amp; Orbital Radar Array).
        </span>
      </div>
      <div class="rl-unlocks__tiles-grid">
        <div
          v-for="evt in eventEntries"
          :key="evt.type"
          class="rl-unlocks__tile"
          :class="{'rl-unlocks__tile--locked': !evt.revealed}"
        >
          <template v-if="evt.revealed">
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__tile-icon">{{ evt.icon }}</span>
              <span class="rl-unlocks__tile-name">{{ evt.name }}</span>
              <span
                v-if="!evt.unlocked && debugRevealAll"
                class="rl-unlocks__status-pill rl-unlocks__status-pill--debug"
              >
                DEBUG
              </span>
            </div>
            <p class="rl-unlocks__tile-desc">{{ evt.description }}</p>
          </template>
          <template v-else>
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__tile-icon rl-unlocks__tile-icon--locked">🔒</span>
              <span class="rl-unlocks__tile-name rl-unlocks__tile-name--locked">??? Secret Event</span>
            </div>
            <p class="rl-unlocks__tile-desc rl-unlocks__tile-desc--locked">
              Encounter and complete this rare Random Event during a run to reveal.
            </p>
          </template>
        </div>
      </div>
    </section>

    <!-- 3. Orbital Relics -->
    <section class="rl-unlocks__section">
      <div class="rl-unlocks__section-head">
        <h4 class="rl-unlocks__section-title">
          🚀 Orbital Relics ({{ unlockedRelicsCount }} / {{ relicEntries.length }})
        </h4>
        <span class="rl-unlocks__section-note">
          Claimed from Orbital Supply Drops or hidden Relic Caches during minigames.
        </span>
      </div>
      <div class="rl-unlocks__tiles-grid">
        <div
          v-for="relic in relicEntries"
          :key="relic.id"
          class="rl-unlocks__tile"
          :class="[
            'rl-unlocks__tile--' + relic.rarity,
            {'rl-unlocks__tile--locked': !relic.revealed},
          ]"
        >
          <template v-if="relic.revealed">
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__rarity-pill" :class="'rl-unlocks__rarity-pill--' + relic.rarity">
                {{ rarityLabel(relic.rarity) }}
              </span>
              <span class="rl-unlocks__tile-name">{{ relic.name }}</span>
              <span
                v-if="!relic.unlocked && debugRevealAll"
                class="rl-unlocks__status-pill rl-unlocks__status-pill--debug"
              >
                DEBUG
              </span>
            </div>
            <p class="rl-unlocks__tile-desc">{{ relic.description }}</p>
            <p class="rl-unlocks__tile-flavor">{{ relic.flavor }}</p>
          </template>
          <template v-else>
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__rarity-pill" :class="'rl-unlocks__rarity-pill--' + relic.rarity">
                {{ rarityLabel(relic.rarity) }}
              </span>
              <span class="rl-unlocks__tile-name rl-unlocks__tile-name--locked">??? Relic</span>
            </div>
            <p class="rl-unlocks__tile-desc rl-unlocks__tile-desc--locked">
              Claim this {{ rarityLabel(relic.rarity) }} Relic in an Orbital Supply Drop to unlock.
            </p>
          </template>
        </div>
      </div>
    </section>

    <!-- 4. Mission Contracts -->
    <section class="rl-unlocks__section">
      <div class="rl-unlocks__section-head">
        <h4 class="rl-unlocks__section-title">
          📜 Mission Contracts ({{ unlockedContractsCount }} / {{ contractEntries.length }})
        </h4>
        <span class="rl-unlocks__section-note">
          Drafted at run start with Luck-scaled rarity odds.
        </span>
      </div>
      <div class="rl-unlocks__tiles-grid">
        <div
          v-for="contract in contractEntries"
          :key="contract.id"
          class="rl-unlocks__tile"
          :class="[
            'rl-unlocks__tile--' + contract.rarity,
            {'rl-unlocks__tile--locked': !contract.revealed},
          ]"
        >
          <template v-if="contract.revealed">
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__rarity-pill" :class="'rl-unlocks__rarity-pill--' + contract.rarity">
                {{ rarityLabel(contract.rarity) }}
              </span>
              <span class="rl-unlocks__tile-name">{{ contract.name }}</span>
              <span class="rl-unlocks__xp-tag">+{{ contract.xpBonus }} XP</span>
            </div>
            <p class="rl-unlocks__tile-desc">{{ contract.description }}</p>
          </template>
          <template v-else>
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__rarity-pill" :class="'rl-unlocks__rarity-pill--' + contract.rarity">
                {{ rarityLabel(contract.rarity) }}
              </span>
              <span class="rl-unlocks__tile-name rl-unlocks__tile-name--locked">??? Contract</span>
            </div>
            <p class="rl-unlocks__tile-desc rl-unlocks__tile-desc--locked">
              Accept this {{ rarityLabel(contract.rarity) }} Mission Contract at run start to reveal.
            </p>
          </template>
        </div>
      </div>
    </section>

    <!-- 5. Expansion Modules -->
    <section class="rl-unlocks__section">
      <div class="rl-unlocks__section-head">
        <h4 class="rl-unlocks__section-title">
          🪐 Expansion Modules ({{ unlockedExpansionsCount }} / {{ expansionEntries.length }})
        </h4>
        <span class="rl-unlocks__section-note">
          Major Terraforming Mars expansions unlocked permanently in the Ascension Tree.
        </span>
      </div>
      <div class="rl-unlocks__tiles-grid">
        <div
          v-for="exp in expansionEntries"
          :key="exp.id"
          class="rl-unlocks__tile"
          :class="{'rl-unlocks__tile--locked': !exp.revealed}"
        >
          <template v-if="exp.revealed">
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__tile-icon">{{ exp.icon }}</span>
              <span class="rl-unlocks__tile-name">{{ exp.name }}</span>
              <span
                class="rl-unlocks__status-pill"
                :class="exp.unlocked ? 'rl-unlocks__status-pill--permanent' : 'rl-unlocks__status-pill--debug'"
              >
                {{ exp.unlocked ? 'UNLOCKED' : 'DEBUG' }}
              </span>
            </div>
            <p class="rl-unlocks__tile-desc">{{ exp.description }}</p>
          </template>
          <template v-else>
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__tile-icon rl-unlocks__tile-icon--locked">🔒</span>
              <span class="rl-unlocks__tile-name rl-unlocks__tile-name--locked">??? Expansion</span>
            </div>
            <p class="rl-unlocks__tile-desc rl-unlocks__tile-desc--locked">
              Unlock this expansion permanently in the Ascension Tree.
            </p>
          </template>
        </div>
      </div>
    </section>

    <!-- 6. Mission Protocols -->
    <section class="rl-unlocks__section">
      <div class="rl-unlocks__section-head">
        <h4 class="rl-unlocks__section-title">
          🔥 Mission Protocols ({{ unlockedProtocolsCount }} / {{ protocolEntries.length }})
        </h4>
        <span class="rl-unlocks__section-note">
          Opt-in risk/reward run modifiers discovered through runs, minigame events, and ascensions.
        </span>
      </div>
      <div class="rl-unlocks__tiles-grid">
        <div
          v-for="proto in protocolEntries"
          :key="proto.id"
          class="rl-unlocks__tile"
          :class="{'rl-unlocks__tile--locked': !proto.revealed}"
        >
          <template v-if="proto.revealed">
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__tile-icon">{{ proto.icon }}</span>
              <span class="rl-unlocks__tile-name">{{ proto.name }}</span>
              <span
                class="rl-unlocks__status-pill"
                :class="proto.unlocked ? 'rl-unlocks__status-pill--permanent' : 'rl-unlocks__status-pill--debug'"
              >
                {{ proto.unlocked ? `HEAT ${proto.heat}` : 'DEBUG' }}
              </span>
            </div>
            <p class="rl-unlocks__tile-desc">
              {{ proto.constraint }} → +{{ Math.round(proto.xpBonus * 100) }}% XP, +{{ proto.luckBonus }} 🍀 Luck
            </p>
            <p class="rl-unlocks__tile-flavor">Unlock: {{ proto.unlockHint }}</p>
          </template>
          <template v-else>
            <div class="rl-unlocks__tile-top">
              <span class="rl-unlocks__tile-icon rl-unlocks__tile-icon--locked">🔒</span>
              <span class="rl-unlocks__tile-name rl-unlocks__tile-name--locked">??? Protocol (Heat {{ proto.heat }})</span>
            </div>
            <p class="rl-unlocks__tile-desc rl-unlocks__tile-desc--locked">
              {{ proto.unlockHint }}
            </p>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {RoguelikeCardInfoModel} from '@/common/models/GameModel';
import {RoguelikeProfile} from '@/common/roguelike/Profile';
import {computeAscensionEffects} from '@/common/roguelike/AscensionTree';
import {calculateCardLevel} from '@/common/roguelike/CardProgress';
import {
  RELIC_RARITY_LABELS,
  RUN_RELICS,
  RelicRarity,
  RunRelicDef,
  RunRelicId,
} from '@/common/roguelike/RunRelics';
import {RUN_CONTRACTS, RunContractId} from '@/common/roguelike/RunContracts';
import {RUN_EVENT_LABELS, RunEventType} from '@/common/roguelike/RunEvents';
import {ALL_RUN_PROTOCOLS, RunProtocolId} from '@/common/roguelike/RunProtocols';

const DEBUG_STORAGE_KEY = 'tm_roguelike_debug_events';

const EVENT_METADATA: ReadonlyArray<{type: RunEventType; icon: string; description: string}> = [
  {
    type: RunEventType.MARS_DEFENSE,
    icon: '👾',
    description: 'Retro pixel Space Invaders defending Mars! Score combos, defeat the Dreadnought Boss, and roll for bonus Relic Drops.',
  },
  {
    type: RunEventType.ASTEROID_SWEEPER,
    icon: '☄️',
    description: '8×8 space Minesweeper across an orbital debris field. Cash out resources or push your luck to uncover buried Relic Caches.',
  },
  {
    type: RunEventType.SOLAR_FLARE,
    icon: '☀️',
    description: 'Endless momentum-driven orbital skimmer with power-ups (Shield, Magnet, Chrono Slow, 2× Score) and relentless speed escalation.',
  },
];

export default defineComponent({
  name: 'RoguelikeUnlocksTab',
  components: {Card},
  props: {
    profile: {
      type: Object as PropType<RoguelikeProfile>,
      required: true,
    },
  },
  data() {
    let savedDebug = false;
    try {
      savedDebug = localStorage.getItem(DEBUG_STORAGE_KEY) === '1';
    } catch {
      savedDebug = false;
    }
    return {
      debugRevealAll: savedDebug,
    };
  },
  computed: {
    ascensionEffects() {
      return computeAscensionEffects(this.profile.ascensionTree?.unlockedNodes ?? []);
    },
    permanentCustomCardSet(): Set<CardName> {
      return new Set<CardName>(this.ascensionEffects.unlockedCustomCards);
    },
    ascensionTempCardSet(): Set<CardName> {
      return new Set<CardName>(this.profile.ascensionUnlockedCards ?? []);
    },
    discoveredRelicSet(): Set<RunRelicId> {
      const set = new Set<RunRelicId>(this.profile.discoveredRelics ?? []);
      for (const run of this.profile.runHistory ?? []) {
        for (const relicId of run.relics ?? []) {
          set.add(relicId);
        }
      }
      return set;
    },
    discoveredContractSet(): Set<RunContractId> {
      return new Set<RunContractId>(this.profile.discoveredContracts ?? []);
    },
    discoveredEventSet(): Set<RunEventType> {
      return new Set<RunEventType>(this.profile.discoveredEvents ?? []);
    },
    cardProgressMap(): Map<CardName, RoguelikeCardInfoModel> {
      const map = new Map<CardName, RoguelikeCardInfoModel>();
      for (const entry of this.profile.cardProgress ?? []) {
        const p = entry.progress;
        map.set(entry.cardName, {
          level: calculateCardLevel(p.timesPlayed || 0),
          timesPlayed: p.timesPlayed || 0,
          mastered: Boolean(p.mastered),
          freeDeckPurchase: Boolean(p.freeDeckPurchase),
          costReduction: p.costReduction || 0,
          startingMegaCreditsBonus: p.startingMegaCreditsBonus || 0,
          deckPositionBonus: p.deckPositionBonus || 0,
        });
      }
      return map;
    },
    customBlueprintCards() {
      return RUN_RELICS
        .filter((r): r is RunRelicDef & {unlockedCardName: CardName} => r.unlockedCardName !== undefined)
        .map((r) => {
          const isPermanent = this.permanentCustomCardSet.has(r.unlockedCardName);
          const isAscension = this.ascensionTempCardSet.has(r.unlockedCardName);
          const unlocked = isPermanent || isAscension;
          const revealed = unlocked || this.debugRevealAll;
          let statusKind = 'debug';
          let statusLabel = 'DEBUG PREVIEW';
          if (isPermanent) {
            statusKind = 'permanent';
            statusLabel = 'PERMANENT';
          } else if (isAscension) {
            statusKind = 'ascension';
            statusLabel = 'THIS ASCENSION';
          }
          return {
            cardName: r.unlockedCardName,
            rarity: r.rarity,
            unlocked,
            revealed,
            statusKind,
            statusLabel,
            cardInfo: this.cardProgressMap.get(r.unlockedCardName),
          };
        });
    },
    relicEntries() {
      return RUN_RELICS.map((r) => {
        const unlocked = this.discoveredRelicSet.has(r.id);
        return {
          ...r,
          unlocked,
          revealed: unlocked || this.debugRevealAll,
        };
      });
    },
    eventEntries() {
      return EVENT_METADATA.map((e) => {
        const unlocked = this.discoveredEventSet.has(e.type);
        return {
          ...e,
          name: RUN_EVENT_LABELS[e.type],
          unlocked,
          revealed: unlocked || this.debugRevealAll,
        };
      });
    },
    contractEntries() {
      return RUN_CONTRACTS.map((c) => {
        const unlocked = this.discoveredContractSet.has(c.id);
        return {
          ...c,
          unlocked,
          revealed: unlocked || this.debugRevealAll,
        };
      });
    },
    expansionEntries() {
      const fx = this.ascensionEffects;
      const list = [
        {id: 'venus', icon: '♀️', name: 'Venus Next', unlocked: fx.venusExpansionUnlocked, description: 'Adds the Venus scale, floater mechanics, and Venus project cards.'},
        {id: 'colonies', icon: '🛰️', name: 'Colonies', unlocked: fx.coloniesExpansionUnlocked, description: 'Adds outer-system trade colonies and fleet trading actions.'},
        {id: 'turmoil', icon: '🏛️', name: 'Turmoil', unlocked: fx.turmoilExpansionUnlocked, description: 'Adds Martian political parties, global events, and delegates.'},
        {id: 'moon', icon: '🌙', name: 'The Moon', unlocked: fx.moonExpansionUnlocked, description: 'Adds the lunar board with habitat, mining, and logistics tracks.'},
        {id: 'ares', icon: '🌋', name: 'Ares', unlocked: fx.aresExpansionUnlocked, description: 'Adds hazard tiles and adjacency bonuses across the Martian map.'},
        {id: 'pathfinders', icon: '🧭', name: 'Pathfinders', unlocked: fx.pathfindersExpansionUnlocked, description: 'Adds planetary tracks and faction-driven tag rewards.'},
      ];
      return list.map((exp) => ({
        ...exp,
        revealed: exp.unlocked || this.debugRevealAll,
      }));
    },
    discoveredProtocolSet(): Set<RunProtocolId> {
      return new Set<RunProtocolId>(this.profile.discoveredProtocols ?? []);
    },
    protocolEntries() {
      return ALL_RUN_PROTOCOLS.map((p) => {
        const unlocked = this.discoveredProtocolSet.has(p.id);
        return {
          ...p,
          unlocked,
          revealed: unlocked || this.debugRevealAll,
        };
      });
    },
    unlockedCustomCardsCount(): number {
      return this.customBlueprintCards.filter((c) => c.unlocked).length;
    },
    unlockedRelicsCount(): number {
      return this.relicEntries.filter((r) => r.unlocked).length;
    },
    unlockedEventsCount(): number {
      return this.eventEntries.filter((e) => e.unlocked).length;
    },
    unlockedContractsCount(): number {
      return this.contractEntries.filter((c) => c.unlocked).length;
    },
    unlockedExpansionsCount(): number {
      return this.expansionEntries.filter((e) => e.unlocked).length;
    },
    unlockedProtocolsCount(): number {
      return this.protocolEntries.filter((p) => p.unlocked).length;
    },
    unlockedTotalCount(): number {
      return this.unlockedCustomCardsCount +
        this.unlockedRelicsCount +
        this.unlockedEventsCount +
        this.unlockedContractsCount +
        this.unlockedExpansionsCount +
        this.unlockedProtocolsCount;
    },
    totalUnlockablesCount(): number {
      return this.customBlueprintCards.length +
        this.relicEntries.length +
        this.eventEntries.length +
        this.contractEntries.length +
        this.expansionEntries.length +
        this.protocolEntries.length;
    },
    completionPercent(): number {
      if (this.totalUnlockablesCount === 0) {
        return 0;
      }
      return Math.round((this.unlockedTotalCount / this.totalUnlockablesCount) * 100);
    },
  },
  methods: {
    rarityLabel(rarity: RelicRarity): string {
      return RELIC_RARITY_LABELS[rarity] ?? rarity;
    },
    persistDebugToggle(): void {
      try {
        localStorage.setItem(DEBUG_STORAGE_KEY, this.debugRevealAll ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
    },
  },
});
</script>

<style scoped>
.rl-unlocks {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.rl-unlocks__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.rl-unlocks__title {
  margin: 0 0 6px;
  color: #f4a460;
  font-size: 20px;
}

.rl-unlocks__subtitle {
  margin: 0;
  color: #aaa;
  font-size: 13px;
  max-width: 560px;
}

.rl-unlocks__header-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.rl-unlocks__progress-box {
  min-width: 220px;
}

.rl-unlocks__progress-text {
  font-size: 12px;
  color: #cbd5e1;
  text-align: right;
  margin-bottom: 4px;
}

.rl-unlocks__progress-bar {
  height: 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.rl-unlocks__progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #3b82f6, #a855f7, #f59e0b);
  transition: width 0.25s ease;
}

.rl-unlocks__debug-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.45);
  color: #fde68a;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.rl-unlocks__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rl-unlocks__section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.rl-unlocks__section-title {
  margin: 0;
  color: #f8fafc;
  font-size: 16px;
}

.rl-unlocks__section-note {
  color: #94a3b8;
  font-size: 12px;
}

.rl-unlocks__cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 16px;
}

.rl-unlocks__card-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px 12px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.rl-unlocks__card-slot--rare {
  border-color: rgba(59, 130, 246, 0.45);
}

.rl-unlocks__card-slot--epic {
  border-color: rgba(168, 85, 247, 0.5);
}

.rl-unlocks__card-slot--legendary {
  border-color: rgba(245, 158, 11, 0.6);
}

.rl-unlocks__card-slot--mythic {
  border-color: rgba(255, 46, 99, 0.78);
  box-shadow: 0 0 18px rgba(255, 46, 99, 0.28);
}

.rl-unlocks__card-slot--locked {
  background: rgba(8, 10, 18, 0.8);
  border-style: dashed;
}

.rl-unlocks__card-preview {
  display: flex;
  justify-content: center;
}

.rl-unlocks__card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 6px;
}

.rl-unlocks__mystery-card {
  width: 100%;
  min-height: 290px;
  border-radius: 10px;
  background: radial-gradient(circle at 50% 35%, rgba(30, 38, 60, 0.6), rgba(8, 10, 18, 0.95));
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 18px 14px;
  text-align: center;
}

.rl-unlocks__mystery-glyph {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36px;
  font-weight: 900;
  color: rgba(255, 255, 255, 0.25);
  background: rgba(0, 0, 0, 0.45);
  border: 2px dashed rgba(255, 255, 255, 0.2);
}

.rl-unlocks__mystery-name {
  font-size: 14px;
  font-weight: 800;
  color: #64748b;
  letter-spacing: 0.6px;
}

.rl-unlocks__mystery-hint {
  font-size: 11px;
  color: #475569;
  line-height: 1.4;
}

.rl-unlocks__tiles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px;
}

.rl-unlocks__tile {
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rl-unlocks__tile--common {
  border-color: rgba(156, 163, 175, 0.4);
}

.rl-unlocks__tile--uncommon {
  border-color: rgba(34, 197, 94, 0.5);
}

.rl-unlocks__tile--rare {
  border-color: rgba(59, 130, 246, 0.6);
}

.rl-unlocks__tile--epic {
  border-color: rgba(168, 85, 247, 0.65);
}

.rl-unlocks__tile--legendary {
  border-color: rgba(245, 158, 11, 0.78);
}

.rl-unlocks__tile--mythic {
  border-color: rgba(255, 46, 99, 0.88);
  box-shadow: 0 0 16px rgba(255, 46, 99, 0.24);
}

.rl-unlocks__tile--locked {
  background: rgba(8, 10, 18, 0.78);
  border-style: dashed;
  opacity: 0.72;
}

.rl-unlocks__tile-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.rl-unlocks__tile-icon {
  font-size: 16px;
}

.rl-unlocks__tile-icon--locked {
  filter: grayscale(1);
  opacity: 0.55;
}

.rl-unlocks__tile-name {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
}

.rl-unlocks__tile-name--locked {
  color: #64748b;
}

.rl-unlocks__tile-desc {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.35;
}

.rl-unlocks__tile-desc--locked {
  color: #475569;
  font-style: italic;
}

.rl-unlocks__tile-flavor {
  margin: 0;
  font-size: 11px;
  color: #94a3b8;
  font-style: italic;
}

.rl-unlocks__xp-tag {
  margin-left: auto;
  font-size: 10px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.45);
  border-radius: 999px;
  padding: 1px 6px;
}

.rl-unlocks__rarity-pill {
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.rl-unlocks__rarity-pill--common {
  color: #e5e7eb;
  background: rgba(156, 163, 175, 0.22);
  border-color: rgba(156, 163, 175, 0.5);
}

.rl-unlocks__rarity-pill--uncommon {
  color: #bbf7d0;
  background: rgba(34, 197, 94, 0.22);
  border-color: rgba(74, 222, 128, 0.55);
}

.rl-unlocks__rarity-pill--rare {
  color: #bfdbfe;
  background: rgba(59, 130, 246, 0.25);
  border-color: rgba(96, 165, 250, 0.6);
}

.rl-unlocks__rarity-pill--epic {
  color: #e9d5ff;
  background: rgba(168, 85, 247, 0.28);
  border-color: rgba(192, 132, 252, 0.65);
}

.rl-unlocks__rarity-pill--legendary {
  color: #fef3c7;
  background: rgba(245, 158, 11, 0.3);
  border-color: rgba(251, 191, 36, 0.75);
}

.rl-unlocks__rarity-pill--mythic {
  color: #ffd1e0;
  background: rgba(255, 46, 99, 0.32);
  border-color: rgba(255, 107, 157, 0.85);
}

.rl-unlocks__status-pill {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.6px;
  padding: 2px 7px;
  border-radius: 999px;
}

.rl-unlocks__status-pill--permanent {
  background: rgba(34, 197, 94, 0.22);
  color: #86efac;
  border: 1px solid rgba(74, 222, 128, 0.55);
}

.rl-unlocks__status-pill--ascension {
  background: rgba(59, 130, 246, 0.24);
  color: #93c5fd;
  border: 1px solid rgba(96, 165, 250, 0.55);
}

.rl-unlocks__status-pill--debug {
  background: rgba(245, 158, 11, 0.22);
  color: #fde68a;
  border: 1px solid rgba(251, 191, 36, 0.55);
}
</style>
