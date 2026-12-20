<template>
  <div class="roguelike-play">
    <div class="roguelike-play__hero">
      <div>
        <h3 class="roguelike-play__title">Start a Run</h3>
        <p class="roguelike-play__subtitle">
          Solo roguelike on a random board with rarity-tiered Mission Contracts, Orbital Relics, and rare Random Events.
        </p>
        <p class="roguelike-play__meta">
          {{ upgradesUnlocked }} upgrade{{ upgradesUnlocked === 1 ? '' : 's' }} unlocked
          · {{ ascensionNodesUnlocked }} ascension node{{ ascensionNodesUnlocked === 1 ? '' : 's' }}
        </p>
        <div class="roguelike-play__seed-row">
          <input
            v-model="runSeed"
            class="roguelike-play__seed-input"
            placeholder="Optional seed (blank = random)"
            maxlength="48"
          >
          <button type="button" class="roguelike-play__seed-btn" @click="applyDailySeed">
            📅 Daily Seed
          </button>
          <button v-if="runSeed" type="button" class="roguelike-play__seed-clear" @click="runSeed = ''">
            Clear
          </button>
        </div>
        <label class="roguelike-play__debug-toggle" title="Auto-trigger Mars Defense every generation and show an instant trigger button in-game">
          <input v-model="debugEvents" type="checkbox" @change="persistDebugEvents">
          <span>🐛 Debug Mode: Auto-trigger Random Events (Mars Defense)</span>
        </label>
      </div>
      <button
        type="button"
        class="roguelike-play__start"
        @click="$emit('start', {seed: runSeed.trim() || undefined, debugEvents, protocols: effectiveSelectedProtocols})">
        {{ protocolEffects.totalHeat > 0 ? `Start Run (🔥 Heat ${protocolEffects.totalHeat})` : 'Start Roguelike Run' }}
      </button>
    </div>

    <div v-if="!settings" class="roguelike-play__loading">
      Loading run settings…
    </div>

    <template v-else>
      <section class="roguelike-play__section">
        <div class="roguelike-play__protocols-header">
          <h4 class="roguelike-play__section-title">
            🔥 Mission Protocols
            <template v-if="protocolsFeatureUnlocked || debugEvents">
              ({{ discoveredProtocolsCount }} / {{ allProtocols.length }} Discovered)
            </template>
          </h4>
          <div class="roguelike-play__protocols-summary">
            <span v-if="!protocolsFeatureUnlocked && !debugEvents" class="roguelike-play__heat-hint">
              🔒 Unlock <strong>Mission Protocols</strong> in the early Ascension Tree to activate Heat risk/reward modifiers
            </span>
            <span v-else-if="protocolEffects.totalHeat > 0" class="roguelike-play__heat-badge">
              🔥 Heat {{ protocolEffects.totalHeat }} · ×{{ protocolEffects.xpMultiplier.toFixed(2) }} XP · +{{ protocolEffects.luckBonus }} 🍀 Luck
            </span>
            <span v-else class="roguelike-play__heat-hint">
              Discover protocols through runs, minigames &amp; ascensions — toggle to boost XP &amp; Luck
            </span>
          </div>
        </div>
        <div v-if="protocolsFeatureUnlocked || debugEvents" class="roguelike-play__protocols-grid">
          <button
            v-for="p in allProtocols"
            :key="p.id"
            type="button"
            class="roguelike-play__protocol-card"
            :class="{
              'roguelike-play__protocol-card--active': isProtocolActive(p.id),
              'roguelike-play__protocol-card--locked': !isProtocolUnlocked(p.id) && !debugEvents,
            }"
            :disabled="!isProtocolUnlocked(p.id) && !debugEvents"
            @click="toggleProtocol(p.id)"
          >
            <template v-if="isProtocolUnlocked(p.id) || debugEvents">
              <div class="roguelike-play__protocol-top">
                <span class="roguelike-play__protocol-name">{{ p.icon }} {{ p.name }}</span>
                <span class="roguelike-play__protocol-heat">
                  {{ isProtocolUnlocked(p.id) ? `Heat ${p.heat}` : `DEBUG · Heat ${p.heat}` }}
                </span>
              </div>
              <div class="roguelike-play__protocol-constraint">{{ p.constraint }}</div>
              <div class="roguelike-play__protocol-reward">
                +{{ Math.round(p.xpBonus * 100) }}% XP · +{{ p.luckBonus }} 🍀 Luck
              </div>
            </template>
            <template v-else>
              <div class="roguelike-play__protocol-top">
                <span class="roguelike-play__protocol-name roguelike-play__protocol-name--locked">🔒 ??? Protocol</span>
                <span class="roguelike-play__protocol-heat">Heat {{ p.heat }}</span>
              </div>
              <div class="roguelike-play__protocol-hint">{{ p.unlockHint }}</div>
              <div class="roguelike-play__protocol-reward roguelike-play__protocol-reward--locked">
                Undiscovered — complete milestone to unlock
              </div>
            </template>
          </button>
        </div>
      </section>

      <section class="roguelike-play__section">
        <h4 class="roguelike-play__section-title">Run Overview</h4>
        <div class="roguelike-play__grid">
          <div class="roguelike-play__highlight">
            <span class="roguelike-play__highlight-label">Game length</span>
            <strong>{{ effectiveGenerations }} generations</strong>
          </div>
          <div class="roguelike-play__highlight">
            <span class="roguelike-play__highlight-label">Victory goals</span>
            <strong>{{ winTRTarget }} TR · 🌍 Full Terraform (Bonus XP!)</strong>
          </div>
          <div class="roguelike-play__highlight">
            <span class="roguelike-play__highlight-label">Mission Contracts</span>
            <strong>{{ totalContractSlots }} (pick from {{ totalContractChoices }})</strong>
          </div>
          <div class="roguelike-play__highlight">
            <span class="roguelike-play__highlight-label">Random events / gen</span>
            <strong>{{ Math.round(effectiveEventChance * 100) }}%{{ debugEvents ? ' (Debug)' : '' }}</strong>
          </div>
          <div class="roguelike-play__highlight">
            <span class="roguelike-play__highlight-label">Supply drops / run</span>
            <strong>{{ totalSupplyDrops }}</strong>
          </div>
          <div class="roguelike-play__highlight">
            <span class="roguelike-play__highlight-label">Starting Luck</span>
            <LuckTooltip :luck="totalLuck" align="center">
              <strong style="border-bottom: 1px dotted rgba(134, 239, 172, 0.55);">🍀 {{ totalLuck }}</strong>
            </LuckTooltip>
          </div>
          <div v-if="xpMultiplier > 1" :style="bonusStyle(1)">
            XP multiplier: x{{ xpMultiplier.toFixed(2) }}
          </div>
          <div v-if="enabledExpansions.length > 0" :style="bonusStyle(1)">
            Expansions: {{ enabledExpansions.join(', ') }}
          </div>
          <div v-if="settings.unlockedCustomCards && settings.unlockedCustomCards.length > 0" :style="bonusStyle(1)">
            Custom Deck Cards: {{ settings.unlockedCustomCards.join(', ') }}
          </div>
          <div v-if="settings.cardProgressMultiplier > 1" :style="bonusStyle(1)">
            Card progress: x{{ settings.cardProgressMultiplier.toFixed(2) }}
          </div>
        </div>
      </section>

      <section class="roguelike-play__section">
        <h4 class="roguelike-play__section-title">🍀 Luck Impact (Luck {{ totalLuck }} · Relics &amp; Contracts)</h4>
        <div class="roguelike-play__luck-bars">
          <span class="roguelike-play__rarity-pill roguelike-play__rarity-pill--common">
            Common {{ luckOdds.common }}%
          </span>
          <span class="roguelike-play__rarity-pill roguelike-play__rarity-pill--uncommon">
            Uncommon {{ luckOdds.uncommon }}%
          </span>
          <span class="roguelike-play__rarity-pill roguelike-play__rarity-pill--rare">
            Rare {{ luckOdds.rare }}%
          </span>
          <span class="roguelike-play__rarity-pill roguelike-play__rarity-pill--epic">
            Epic {{ luckOdds.epic }}%
          </span>
          <span class="roguelike-play__rarity-pill roguelike-play__rarity-pill--legendary">
            Legendary {{ luckOdds.legendary }}%
          </span>
          <span class="roguelike-play__rarity-pill roguelike-play__rarity-pill--mythic">
            Mythic {{ luckOdds.mythic }}%
          </span>
        </div>
        <div class="roguelike-play__luck-meta">
          <span>Minigame frequency boost: <strong>+{{ luckEventBonusPercent }}% / gen</strong></span>
          <span>Hidden Relic spawn (Sweeper / Solar Flare): <strong>{{ hiddenRelicPercent }}%</strong></span>
        </div>
      </section>

      <section class="roguelike-play__section">
        <h4 class="roguelike-play__section-title">Starting Package</h4>
        <div class="roguelike-play__grid">
          <div :style="bonusStyle(settings.netTRBonus)">Starting TR: {{ totalStartingTR }}</div>
          <div :style="bonusStyle(settings.netMCBonus)">Starting M€: {{ formatDelta(settings.netMCBonus) }}</div>
          <div :style="bonusStyle(settings.netCardDrawBonus)">Project cards: {{ totalStartingCards }}</div>
          <div v-if="settings.corporationChoices > 2" :style="bonusStyle(settings.corporationChoices - 2)">
            Corporations: {{ settings.corporationChoices }}
          </div>
          <div v-if="settings.preludeSlots > 0" :style="bonusStyle(settings.preludeSlots)">
            Preludes: {{ settings.preludeSlots }}
          </div>
        </div>
      </section>

      <section
        v-if="hasStartingResources"
        class="roguelike-play__section"
      >
        <h4 class="roguelike-play__section-title">Starting Resources</h4>
        <div class="roguelike-play__grid">
          <div v-if="bonuses.startingSteelBonus > 0" :style="bonusStyle(bonuses.startingSteelBonus)">
            Steel: +{{ bonuses.startingSteelBonus }}
          </div>
          <div v-if="bonuses.startingTitaniumBonus > 0" :style="bonusStyle(bonuses.startingTitaniumBonus)">
            Titanium: +{{ bonuses.startingTitaniumBonus }}
          </div>
          <div v-if="bonuses.startingPlantsBonus > 0" :style="bonusStyle(bonuses.startingPlantsBonus)">
            Plants: +{{ bonuses.startingPlantsBonus }}
          </div>
          <div v-if="bonuses.startingEnergyBonus > 0" :style="bonusStyle(bonuses.startingEnergyBonus)">
            Energy: +{{ bonuses.startingEnergyBonus }}
          </div>
          <div v-if="bonuses.startingHeatBonus > 0" :style="bonusStyle(bonuses.startingHeatBonus)">
            Heat: +{{ bonuses.startingHeatBonus }}
          </div>
        </div>
      </section>

      <section
        v-if="hasProductionBonuses"
        class="roguelike-play__section"
      >
        <h4 class="roguelike-play__section-title">Starting Production</h4>
        <div class="roguelike-play__grid">
          <div v-if="bonuses.productionMegacreditsBonus > 0" :style="bonusStyle(bonuses.productionMegacreditsBonus)">
            M€ production: +{{ bonuses.productionMegacreditsBonus }}
          </div>
          <div v-if="bonuses.productionSteelBonus > 0" :style="bonusStyle(bonuses.productionSteelBonus)">
            Steel production: +{{ bonuses.productionSteelBonus }}
          </div>
          <div v-if="bonuses.productionTitaniumBonus > 0" :style="bonusStyle(bonuses.productionTitaniumBonus)">
            Titanium production: +{{ bonuses.productionTitaniumBonus }}
          </div>
          <div v-if="bonuses.productionPlantsBonus > 0" :style="bonusStyle(bonuses.productionPlantsBonus)">
            Plants production: +{{ bonuses.productionPlantsBonus }}
          </div>
          <div v-if="bonuses.productionEnergyBonus > 0" :style="bonusStyle(bonuses.productionEnergyBonus)">
            Energy production: +{{ bonuses.productionEnergyBonus }}
          </div>
          <div v-if="bonuses.productionHeatBonus > 0" :style="bonusStyle(bonuses.productionHeatBonus)">
            Heat production: +{{ bonuses.productionHeatBonus }}
          </div>
        </div>
      </section>

      <section
        v-if="hasModifiers"
        class="roguelike-play__section"
      >
        <h4 class="roguelike-play__section-title">Modifiers</h4>
        <div class="roguelike-play__grid">
          <div v-if="settings.cardCostIncrease > 0" :style="bonusStyle(-settings.cardCostIncrease)">
            Card cost: +{{ settings.cardCostIncrease }} M€
          </div>
          <div v-if="netGenerationBonus !== 0" :style="bonusStyle(netGenerationBonus)">
            Extra generations: {{ formatDelta(netGenerationBonus) }}
          </div>
          <div v-if="masteredCount > 0" :style="bonusStyle(1)">
            Mastered cards in opening hand: {{ masteredCount }}
          </div>
          <div v-if="settings.startingUpgradePoints > 0" :style="bonusStyle(1)">
            Next cycle bonus: {{ settings.startingUpgradePoints }} upgrade pt{{ settings.startingUpgradePoints === 1 ? '' : 's' }}
          </div>
          <div v-if="settings.cardStartingLevel > 0" :style="bonusStyle(1)">
            Cards start at level {{ settings.cardStartingLevel }}
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {ComputedUpgradeBonuses} from '@/common/roguelike/UpgradeTreeState';
import {ROGUELIKE_WIN_TR} from '@/common/roguelike/constants';
import {LUCK_EVENT_CHANCE_PER_POINT, computeEffectiveEventChance, computeHiddenRelicSpawnChance} from '@/common/roguelike/RunEvents';
import {BASE_SUPPLY_DROPS, MAX_SUPPLY_DROPS, getRelicRarityWeights} from '@/common/roguelike/RunRelics';
import {
  BASE_CONTRACT_CHOICES,
  BASE_CONTRACT_SLOTS,
  MAX_CONTRACT_CHOICES,
  MAX_CONTRACT_SLOTS,
} from '@/common/roguelike/RunContracts';
import {
  ALL_RUN_PROTOCOLS,
  ComputedProtocolEffects,
  RunProtocolId,
  computeProtocolEffects,
  sanitizeProtocolIds,
} from '@/common/roguelike/RunProtocols';
import LuckTooltip from '@/client/components/roguelike/LuckTooltip.vue';

type PlaySettings = {
  totalGenerations: number;
  netTRBonus: number;
  netMCBonus: number;
  netCardDrawBonus: number;
  corporationChoices: number;
  preludeSlots: number;
  cardCostIncrease: number;
  cardProgressMultiplier: number;
  startingUpgradePoints: number;
  cardStartingLevel: number;
  unlockedCustomCards?: string[];
  upgradeBonuses: ComputedUpgradeBonuses;
  ascension?: {
    xpMultiplier: number;
    highestAscensionRecordXPMultiplier: number;
    effects: {
      generationBonus: number;
      moonExpansionUnlocked: boolean;
      venusExpansionUnlocked: boolean;
      coloniesExpansionUnlocked: boolean;
      turmoilExpansionUnlocked?: boolean;
      aresExpansionUnlocked?: boolean;
      pathfindersExpansionUnlocked?: boolean;
      productionMCBonus?: number;
      eventChanceBonus?: number;
      eventRewardBonus?: number;
      supplyDropsBonus?: number;
      luckBonus?: number;
      contractSlotsBonus?: number;
      contractChoicesBonus?: number;
      cardEditionsUnlocked?: boolean;
      missionProtocolsUnlocked?: boolean;
    };
  };
};

export default defineComponent({
  name: 'RoguelikePlayTab',
  components: {
    LuckTooltip,
  },
  props: {
    settings: {
      type: Object as PropType<PlaySettings | null>,
      default: null,
    },
    totalStartingTR: {
      type: Number,
      required: true,
    },
    totalStartingCards: {
      type: Number,
      required: true,
    },
    masteredCount: {
      type: Number,
      required: true,
    },
    upgradesUnlocked: {
      type: Number,
      required: true,
    },
    ascensionNodesUnlocked: {
      type: Number,
      required: true,
    },
    unlockedProtocols: {
      type: Array as PropType<ReadonlyArray<RunProtocolId>>,
      default: () => [],
    },
  },
  emits: ['start'],
  data() {
    let savedDebug = false;
    let savedProtocols: RunProtocolId[] = [];
    try {
      savedDebug = localStorage.getItem('tm_roguelike_debug_events') === '1';
      const rawProtocols = localStorage.getItem('tm_roguelike_selected_protocols');
      if (rawProtocols) {
        savedProtocols = sanitizeProtocolIds(JSON.parse(rawProtocols));
      }
    } catch {
      savedDebug = false;
      savedProtocols = [];
    }
    return {
      runSeed: '',
      debugEvents: savedDebug,
      winTRTarget: ROGUELIKE_WIN_TR,
      allProtocols: ALL_RUN_PROTOCOLS,
      selectedProtocols: savedProtocols,
    };
  },
  computed: {
    protocolsFeatureUnlocked(): boolean {
      return Boolean(this.settings?.ascension?.effects?.missionProtocolsUnlocked);
    },
    unlockedProtocolSet(): Set<RunProtocolId> {
      return new Set(this.unlockedProtocols);
    },
    effectiveSelectedProtocols(): RunProtocolId[] {
      if (!this.protocolsFeatureUnlocked && !this.debugEvents) {
        return [];
      }
      return this.selectedProtocols.filter((id) => this.debugEvents || this.unlockedProtocolSet.has(id));
    },
    discoveredProtocolsCount(): number {
      return this.allProtocols.filter((p) => this.unlockedProtocolSet.has(p.id)).length;
    },
    protocolEffects(): ComputedProtocolEffects {
      return computeProtocolEffects(this.effectiveSelectedProtocols);
    },
    effectiveGenerations(): number {
      const base = this.settings?.totalGenerations ?? 8;
      return Math.max(4, base + this.protocolEffects.generationDelta);
    },
    bonuses(): ComputedUpgradeBonuses {
      return this.settings?.upgradeBonuses ?? {
        startingTRBonus: 0,
        startingMCBonus: 0,
        startingSteelBonus: 0,
        startingTitaniumBonus: 0,
        startingPlantsBonus: 0,
        startingEnergyBonus: 0,
        startingHeatBonus: 0,
        productionMegacreditsBonus: 0,
        productionSteelBonus: 0,
        productionTitaniumBonus: 0,
        productionPlantsBonus: 0,
        productionEnergyBonus: 0,
        productionHeatBonus: 0,
        corporationChoices: 0,
        preludeSlots: 0,
        preludeChoices: 0,
        extraCardDraw: 0,
        maxBanSlots: 0,
        cardProgressMultiplierBonus: 0,
        cardProgressMultiplier: 1,
        generationBonus: 0,
        xpMultiplierBonus: 0,
        xpMultiplier: 1,
        xpParameterBonus: 0,
        xpWinBonus: 0,
        xpStreakBonus: 0,
        eventChanceBonus: 0,
        eventRewardBonus: 0,
        supplyDropsBonus: 0,
        luckBonus: 0,
        contractSlotsBonus: 0,
        contractChoicesBonus: 0,
        blackMarketUnlocked: false,
        ascensionUnlocked: false,
      };
    },
    effectiveEventChance(): number {
      return computeEffectiveEventChance(
        this.bonuses.eventChanceBonus + this.protocolEffects.eventChanceBonus,
        this.settings?.ascension?.effects.eventChanceBonus ?? 0,
        this.debugEvents,
        this.totalLuck,
      );
    },
    totalSupplyDrops(): number {
      const extra = this.bonuses.supplyDropsBonus + (this.settings?.ascension?.effects.supplyDropsBonus ?? 0);
      return Math.min(MAX_SUPPLY_DROPS, BASE_SUPPLY_DROPS + extra);
    },
    totalContractSlots(): number {
      const extra = this.bonuses.contractSlotsBonus + (this.settings?.ascension?.effects.contractSlotsBonus ?? 0);
      return Math.min(MAX_CONTRACT_SLOTS, BASE_CONTRACT_SLOTS + extra);
    },
    totalContractChoices(): number {
      const extra = this.bonuses.contractChoicesBonus + (this.settings?.ascension?.effects.contractChoicesBonus ?? 0);
      return Math.min(MAX_CONTRACT_CHOICES, BASE_CONTRACT_CHOICES + extra);
    },
    totalLuck(): number {
      return this.bonuses.luckBonus +
        (this.settings?.ascension?.effects.luckBonus ?? 0) +
        this.protocolEffects.luckBonus;
    },
    luckOdds(): {common: number; uncommon: number; rare: number; epic: number; legendary: number; mythic: number} {
      return getRelicRarityWeights(this.totalLuck);
    },
    luckEventBonusPercent(): string {
      return (this.totalLuck * LUCK_EVENT_CHANCE_PER_POINT * 100).toFixed(1);
    },
    hiddenRelicPercent(): number {
      return Math.round(computeHiddenRelicSpawnChance(this.totalLuck) * 100);
    },
    hasStartingResources(): boolean {
      const b = this.bonuses;
      return b.startingSteelBonus > 0 ||
        b.startingTitaniumBonus > 0 ||
        b.startingPlantsBonus > 0 ||
        b.startingEnergyBonus > 0 ||
        b.startingHeatBonus > 0;
    },
    hasProductionBonuses(): boolean {
      const b = this.bonuses;
      return b.productionMegacreditsBonus > 0 ||
        b.productionSteelBonus > 0 ||
        b.productionTitaniumBonus > 0 ||
        b.productionPlantsBonus > 0 ||
        b.productionEnergyBonus > 0 ||
        b.productionHeatBonus > 0;
    },
    hasModifiers(): boolean {
      if (!this.settings) {
        return false;
      }
      return this.settings.cardCostIncrease > 0 ||
        this.netGenerationBonus !== 0 ||
        this.masteredCount > 0 ||
        this.settings.startingUpgradePoints > 0 ||
        this.settings.cardStartingLevel > 0;
    },
    xpMultiplier(): number {
      if (!this.settings) {
        return 1;
      }
      return (this.settings.ascension?.xpMultiplier ?? 1) *
        (this.settings.ascension?.highestAscensionRecordXPMultiplier ?? 1) *
        (this.settings.upgradeBonuses?.xpMultiplier ?? 1) *
        this.protocolEffects.xpMultiplier;
    },
    netGenerationBonus(): number {
      if (!this.settings) {
        return 0;
      }
      return this.bonuses.generationBonus + (this.settings.ascension?.effects.generationBonus ?? 0);
    },
    enabledExpansions(): string[] {
      const effects = this.settings?.ascension?.effects;
      if (!effects) {
        return [];
      }
      const expansions: string[] = [];
      if (effects.moonExpansionUnlocked) {
        expansions.push('Moon');
      }
      if (effects.venusExpansionUnlocked) {
        expansions.push('Venus Next');
      }
      if (effects.coloniesExpansionUnlocked) {
        expansions.push('Colonies');
      }
      if (effects.turmoilExpansionUnlocked) {
        expansions.push('Turmoil');
      }
      if (effects.aresExpansionUnlocked) {
        expansions.push('Ares');
      }
      if (effects.pathfindersExpansionUnlocked) {
        expansions.push('Pathfinders');
      }
      return expansions;
    },
  },
  methods: {
    isProtocolUnlocked(id: RunProtocolId): boolean {
      return this.unlockedProtocolSet.has(id);
    },
    isProtocolActive(id: RunProtocolId): boolean {
      return this.effectiveSelectedProtocols.includes(id);
    },
    toggleProtocol(id: RunProtocolId): void {
      if (!this.isProtocolUnlocked(id) && !this.debugEvents) {
        return;
      }
      const idx = this.selectedProtocols.indexOf(id);
      if (idx >= 0) {
        this.selectedProtocols.splice(idx, 1);
      } else {
        this.selectedProtocols.push(id);
      }
      this.persistSelectedProtocols();
    },
    persistSelectedProtocols(): void {
      try {
        localStorage.setItem('tm_roguelike_selected_protocols', JSON.stringify(this.selectedProtocols));
      } catch {
        // ignore storage errors
      }
    },
    persistDebugEvents(): void {
      try {
        localStorage.setItem('tm_roguelike_debug_events', this.debugEvents ? '1' : '0');
      } catch {
        // ignore storage errors
      }
    },
    applyDailySeed(): void {
      const today = new Date().toISOString().slice(0, 10);
      this.runSeed = `MARS-${today}`;
    },
    formatDelta(value: number): string {
      if (value > 0) {
        return '+' + value;
      }
      if (value < 0) {
        return String(value);
      }
      return '+0';
    },
    bonusStyle(value: number): string {
      const color = value > 0 ? '#7d7' : value < 0 ? '#e88' : '#aaa';
      return 'padding: 8px 10px; background: rgba(255,255,255,0.05); border-radius: 4px; color: ' + color + ';';
    },
  },
});
</script>

<style scoped>
.roguelike-play {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.roguelike-play__seed-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  align-items: center;
}

.roguelike-play__debug-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid rgba(181, 123, 255, 0.45);
  background: rgba(160, 80, 255, 0.12);
  color: #e4ccff;
  font-size: 12px;
  cursor: pointer;
  user-select: none;
}

.roguelike-play__seed-input {
  padding: 6px 10px;
  border-radius: 4px;
  border: 1px solid #555;
  background: #141428;
  color: #fff;
  font-size: 13px;
  width: 220px;
  max-width: 100%;
}

.roguelike-play__seed-btn,
.roguelike-play__seed-clear {
  padding: 6px 10px;
  border-radius: 4px;
  border: 1px solid #666;
  background: #2b2b48;
  color: #ffd580;
  font-size: 12px;
  cursor: pointer;
}

.roguelike-play__seed-clear {
  color: #bbb;
}

.roguelike-play__hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding: 20px 22px;
  border-radius: 10px;
  background: rgba(244, 164, 96, 0.1);
  border: 2px solid #f4a460;
}

.roguelike-play__title {
  margin: 0 0 6px;
  color: #f4a460;
  font-size: 22px;
}

.roguelike-play__subtitle {
  margin: 0 0 8px;
  color: #ccc;
  font-size: 14px;
  max-width: 520px;
}

.roguelike-play__meta {
  margin: 0;
  color: #888;
  font-size: 13px;
}

.roguelike-play__start {
  padding: 15px 36px;
  border: none;
  border-radius: 8px;
  background: #f4a460;
  color: #111;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.roguelike-play__start:hover {
  background: #ffc080;
}

.roguelike-play__loading {
  color: #888;
  font-size: 14px;
}

.roguelike-play__section {
  padding: 16px 18px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.roguelike-play__section-title {
  margin: 0 0 12px;
  color: #f4a460;
  font-size: 15px;
  font-weight: 700;
}

.roguelike-play__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 8px;
}

.roguelike-play__highlight {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(140, 200, 255, 0.12);
  border: 1px solid #8cf;
  color: #e8edf5;
}

.roguelike-play__highlight-label {
  color: #8cf;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.roguelike-play__highlight strong {
  color: #fff;
  font-size: 18px;
}

.roguelike-play__luck-bars {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.roguelike-play__rarity-pill {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.roguelike-play__rarity-pill--common {
  background: rgba(148, 163, 184, 0.16);
  border: 1px solid #94a3b8;
  color: #cbd5e1;
}

.roguelike-play__rarity-pill--uncommon {
  background: rgba(74, 222, 128, 0.16);
  border: 1px solid #4ade80;
  color: #86efac;
}

.roguelike-play__rarity-pill--rare {
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid #38bdf8;
  color: #7dd3fc;
}

.roguelike-play__rarity-pill--epic {
  background: rgba(192, 132, 252, 0.18);
  border: 1px solid #c084fc;
  color: #e9d5ff;
}

.roguelike-play__rarity-pill--legendary {
  background: rgba(251, 191, 36, 0.2);
  border: 1px solid #fbbf24;
  color: #fde68a;
}

.roguelike-play__rarity-pill--mythic {
  background: rgba(255, 46, 99, 0.24);
  border: 1px solid #ff2e63;
  color: #ffd1e0;
}

.roguelike-play__luck-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
  color: #c5d0e6;
}

.roguelike-play__protocols-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.roguelike-play__protocols-header .roguelike-play__section-title {
  margin-bottom: 0;
}

.roguelike-play__heat-badge {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(249, 115, 22, 0.25);
  border: 1px solid #fb923c;
}

.roguelike-play__heat-hint {
  font-size: 12px;
  color: #94a3b8;
}

.roguelike-play__protocols-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.roguelike-play__protocol-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1.5px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 23, 42, 0.65);
  color: #e2e8f0;
  text-align: left;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
}

.roguelike-play__protocol-card:hover {
  transform: translateY(-2px);
  border-color: rgba(251, 146, 60, 0.6);
}

.roguelike-play__protocol-card--active {
  border-color: #fb923c;
  background: linear-gradient(155deg, rgba(124, 45, 18, 0.52), rgba(30, 18, 22, 0.85));
  box-shadow: 0 6px 20px rgba(249, 115, 22, 0.25);
}

.roguelike-play__protocol-card--locked {
  background: rgba(8, 12, 22, 0.72);
  border-style: dashed;
  border-color: rgba(148, 163, 184, 0.25);
  opacity: 0.72;
  cursor: not-allowed;
}

.roguelike-play__protocol-card--locked:hover {
  transform: none;
  border-color: rgba(148, 163, 184, 0.32);
}

.roguelike-play__protocol-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.roguelike-play__protocol-name {
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
}

.roguelike-play__protocol-name--locked {
  color: #94a3b8;
}

.roguelike-play__protocol-heat {
  font-size: 10px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  color: #fed7aa;
  background: rgba(249, 115, 22, 0.22);
  border: 1px solid rgba(251, 146, 60, 0.55);
}

.roguelike-play__protocol-constraint {
  font-size: 12px;
  color: #fca5a5;
  line-height: 1.3;
}

.roguelike-play__protocol-hint {
  font-size: 11px;
  color: #94a3b8;
  font-style: italic;
  line-height: 1.35;
}

.roguelike-play__protocol-reward {
  font-size: 11px;
  font-weight: 700;
  color: #86efac;
  margin-top: auto;
}

.roguelike-play__protocol-reward--locked {
  color: #64748b;
}
</style>
