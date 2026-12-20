<template>
  <span class="luck-tooltip-wrap" tabindex="0">
    <slot />
    <div
      class="luck-tooltip-card"
      :class="'luck-tooltip-card--' + align"
      role="tooltip"
    >
      <div class="luck-tooltip-header">
        <span>🍀 LUCK BENEFITS</span>
        <span class="luck-tooltip-val">Luck {{ luck }}</span>
      </div>

      <div class="luck-tooltip-section-label">Relic &amp; Contract Rarity Odds</div>
      <div class="luck-tooltip-odds">
        <span class="luck-pill luck-pill--common">Common {{ odds.common }}%</span>
        <span class="luck-pill luck-pill--uncommon">Uncommon {{ odds.uncommon }}%</span>
        <span class="luck-pill luck-pill--rare">Rare {{ odds.rare }}%</span>
        <span class="luck-pill luck-pill--epic">Epic {{ odds.epic }}%</span>
        <span class="luck-pill luck-pill--legendary">Legendary {{ odds.legendary }}%</span>
        <span class="luck-pill luck-pill--mythic">Mythic {{ odds.mythic }}%</span>
      </div>

      <div class="luck-tooltip-thresholds">
        <div class="luck-threshold" :class="{'luck-threshold--unlocked': luck >= 15}">
          <span>{{ luck >= 15 ? '✓' : '🔒' }} <strong>Epic</strong> tier</span>
          <span>{{ luck >= 15 ? 'Unlocked' : 'Needs 15 Luck' }}</span>
        </div>
        <div class="luck-threshold" :class="{'luck-threshold--unlocked': luck >= 35}">
          <span>{{ luck >= 35 ? '✓' : '🔒' }} <strong>Legendary</strong> tier</span>
          <span>{{ luck >= 35 ? 'Unlocked' : 'Needs 35 Luck' }}</span>
        </div>
        <div class="luck-threshold" :class="{'luck-threshold--unlocked': luck >= 75}">
          <span>{{ luck >= 75 ? '✓' : '🔒' }} <strong>Mythic</strong> tier</span>
          <span>{{ luck >= 75 ? 'Unlocked' : 'Needs 75 Luck' }}</span>
        </div>
      </div>

      <div class="luck-tooltip-section-label">Card Edition &amp; Market Forge Odds</div>
      <ul class="luck-tooltip-list">
        <li>
          <span>✨ Drawn card Edition chance:</span>
          <strong>{{ cardEditionPct }}%</strong>
        </li>
        <li>
          <span>📦 Smuggled Blueprints (3×):</span>
          <strong>{{ smuggledEditionPct }}%</strong>
        </li>
      </ul>
      <div class="luck-tooltip-odds">
        <span class="luck-pill luck-pill--rare">⚡ Overclock {{ editionWeights.overclocked }}%</span>
        <span class="luck-pill luck-pill--legendary">✨ Gilded {{ editionWeights.gilded }}%</span>
        <span class="luck-pill luck-pill--uncommon">💎 Vintage {{ editionWeights.vintage }}%</span>
        <span class="luck-pill luck-pill--uncommon">🌍 Terra {{ editionWeights.terra_charged }}%</span>
        <span class="luck-pill luck-pill--epic">🔁 Echo {{ editionWeights.echo }}%</span>
      </div>

      <div class="luck-tooltip-section-label">Event &amp; Minigame Odds</div>
      <ul class="luck-tooltip-list">
        <li>
          <span>👾 Minigame frequency:</span>
          <strong>+{{ eventBonusPct }}% / gen</strong>
        </li>
        <li>
          <span>💎 Hidden Relic (Sweeper / Flare):</span>
          <strong>{{ hiddenRelicPct }}%</strong>
        </li>
        <li>
          <span>🚀 Mars Defense bonus relic:</span>
          <strong>+{{ marsDefenseBonusPct }}%</strong>
        </li>
      </ul>

      <div class="luck-tooltip-footer">
        Sources: Upgrades · Ascensions · Protocols · Relics · Holo-Dice
      </div>
    </div>
  </span>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {RelicRarity, getRelicRarityWeights} from '@/common/roguelike/RunRelics';
import {
  LUCK_EVENT_CHANCE_PER_POINT,
  computeHiddenRelicSpawnChance,
} from '@/common/roguelike/RunEvents';
import {
  CardEdition,
  computeCardEditionChance,
  getCardEditionWeights,
} from '@/common/roguelike/CardEditions';

export default defineComponent({
  name: 'LuckTooltip',
  props: {
    luck: {
      type: Number,
      required: true,
    },
    align: {
      type: String as PropType<'left' | 'center' | 'right'>,
      default: 'center',
    },
  },
  computed: {
    odds(): Record<RelicRarity, number> {
      return getRelicRarityWeights(this.luck);
    },
    editionWeights(): Record<CardEdition, number> {
      return getCardEditionWeights(this.luck);
    },
    cardEditionPct(): string {
      return (computeCardEditionChance(this.luck, 1) * 100).toFixed(1);
    },
    smuggledEditionPct(): string {
      return (computeCardEditionChance(this.luck, 3) * 100).toFixed(1);
    },
    eventBonusPct(): string {
      return (Math.max(0, this.luck) * LUCK_EVENT_CHANCE_PER_POINT * 100).toFixed(1);
    },
    hiddenRelicPct(): number {
      return Math.round(computeHiddenRelicSpawnChance(this.luck) * 100);
    },
    marsDefenseBonusPct(): string {
      // +2.5% per 10 Luck (0.0025 per Luck) on 1,800+ score
      return (Math.min(40, Math.max(0, this.luck) * 0.25)).toFixed(1);
    },
  },
});
</script>

<style scoped>
.luck-tooltip-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: help;
}

.luck-tooltip-card {
  position: absolute;
  top: calc(100% + 10px);
  z-index: 9900;
  width: 290px;
  padding: 12px 14px;
  border-radius: 12px;
  background: linear-gradient(165deg, rgba(16, 24, 44, 0.98), rgba(9, 13, 26, 0.99));
  border: 1.5px solid rgba(74, 222, 128, 0.6);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.72), 0 0 22px rgba(74, 222, 128, 0.16);
  color: #e2e8f0;
  text-align: left;
  font-size: 12px;
  line-height: 1.35;
  pointer-events: none;
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 0.14s ease, transform 0.14s ease;
}

.luck-tooltip-card--center {
  left: 50%;
  transform: translate(-50%, -4px);
}

.luck-tooltip-card--left {
  left: 0;
}

.luck-tooltip-card--right {
  right: 0;
}

.luck-tooltip-wrap:hover .luck-tooltip-card,
.luck-tooltip-wrap:focus-within .luck-tooltip-card {
  opacity: 1;
  transform: translateY(0);
}

.luck-tooltip-wrap:hover .luck-tooltip-card--center,
.luck-tooltip-wrap:focus-within .luck-tooltip-card--center {
  transform: translate(-50%, 0);
}

.luck-tooltip-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #86efac;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.luck-tooltip-val {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(74, 222, 128, 0.18);
  border: 1px solid rgba(74, 222, 128, 0.5);
  color: #bbf7d0;
  font-size: 11px;
}

.luck-tooltip-section-label {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #94a3b8;
  margin-bottom: 6px;
}

.luck-tooltip-odds {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 9px;
}

.luck-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.luck-pill--common {
  background: rgba(148, 163, 184, 0.16);
  border-color: rgba(148, 163, 184, 0.45);
  color: #cbd5e1;
}

.luck-pill--uncommon {
  background: rgba(74, 222, 128, 0.16);
  border-color: rgba(74, 222, 128, 0.45);
  color: #86efac;
}

.luck-pill--rare {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
}

.luck-pill--epic {
  background: rgba(192, 132, 252, 0.18);
  border-color: rgba(192, 132, 252, 0.5);
  color: #e9d5ff;
}

.luck-pill--legendary {
  background: rgba(251, 191, 36, 0.2);
  border-color: rgba(251, 191, 36, 0.55);
  color: #fde68a;
}

.luck-pill--mythic {
  background: rgba(255, 46, 99, 0.24);
  border-color: rgba(255, 46, 99, 0.65);
  color: #ffd1e0;
}

.luck-tooltip-thresholds {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.35);
  margin-bottom: 9px;
}

.luck-threshold {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #94a3b8;
}

.luck-threshold--unlocked {
  color: #bbf7d0;
}

.luck-tooltip-list {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.luck-tooltip-list li {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #cbd5e1;
}

.luck-tooltip-list strong {
  color: #86efac;
}

.luck-tooltip-footer {
  padding-top: 7px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 10px;
  color: #94a3b8;
  text-align: center;
}
</style>
