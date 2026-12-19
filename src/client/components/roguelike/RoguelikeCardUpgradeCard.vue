<template>
  <div
    class="rl-card-upgrade"
    :class="{
      'rl-card-upgrade--ready': !isBanned && availablePoints > 0,
      'rl-card-upgrade--mastered': !isBanned && availablePoints === 0 && progress.mastered,
      'rl-card-upgrade--banned': isBanned,
    }"
  >
    <div class="rl-card-upgrade__art">
      <Card :card="cardArt" />
    </div>

    <div class="rl-card-upgrade__details">
      <div v-if="showTitle" class="rl-card-upgrade__title">{{ cardName }}</div>
      <div class="rl-card-upgrade__meta">
        Level {{ level }} | Played {{ progress.timesPlayed }}x
        <span> | {{ playsToNext }} play(s) to next level</span>
        <span v-if="progress.mastered" class="rl-card-upgrade__mastered">★ MASTERED</span>
      </div>
      <div v-if="banLabel" class="rl-card-upgrade__ban-label">
        {{ banLabel }}
      </div>
      <div
        class="rl-card-upgrade__points"
        :class="{'rl-card-upgrade__points--active': availablePoints > 0}"
      >
        {{ availablePoints }} upgrade point(s) available
      </div>

      <div class="rl-card-upgrade__list">
        <div v-for="row in upgradeRows" :key="row.def.id" class="rl-card-upgrade__row">
          <div class="rl-card-upgrade__row-main">
            <div>
              <span :class="row.ranks > 0 ? 'rl-card-upgrade__name--owned' : 'rl-card-upgrade__name'">
                {{ row.def.name }}
              </span>
              <span class="rl-card-upgrade__rank"> ({{ row.ranks }}/{{ row.maxRank }})</span>
              <span class="rl-card-upgrade__cost"> · {{ row.def.pointCost }}pt</span>
              <span class="rl-card-upgrade__desc" :title="row.def.description"> · {{ row.def.description }}</span>
            </div>
            <button
              type="button"
              class="rl-card-upgrade__buy"
              :disabled="!row.canBuy"
              @click="$emit('buy', row.def.id)"
            >
              {{ row.isMaxed ? 'Maxed' : 'Buy' }}
            </button>
          </div>
          <div v-if="row.lockReason" class="rl-card-upgrade__lock">
            {{ row.lockReason }}
          </div>
        </div>
      </div>
    </div>

    <button
      v-if="showSkip"
      type="button"
      class="rl-card-upgrade__skip"
      @click="$emit('skip')"
    >
      Skip for now
    </button>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import Card from '@/client/components/card/Card.vue';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {getCard} from '@/client/cards/ClientCardManifest';
import {CardProgress, calculateCardLevel, playsToNextLevel} from '@/common/roguelike/CardProgress';
import {
  canPurchaseCardUpgrade,
  getAvailablePoints,
  getCardUpgradeMaxRank,
  getCardUpgradesForType,
  CardUpgradeDef,
} from '@/common/roguelike/CardUpgrade';

interface UpgradeRow {
  def: CardUpgradeDef;
  ranks: number;
  maxRank: number;
  isMaxed: boolean;
  canBuy: boolean;
  lockReason: string;
}

export default defineComponent({
  name: 'RoguelikeCardUpgradeCard',
  components: {Card},
  props: {
    cardName: {
      type: String,
      required: true,
    },
    progress: {
      type: Object as PropType<CardProgress>,
      required: true,
    },
    showSkip: {
      type: Boolean,
      default: true,
    },
    showTitle: {
      type: Boolean,
      default: true,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    banLabel: {
      type: String,
      default: '',
    },
  },
  emits: ['buy', 'skip'],
  computed: {
    cardInfo() {
      return getCard(this.cardName as CardName);
    },
    cardType(): CardType {
      return this.cardInfo?.type ?? CardType.ACTIVE;
    },
    cardCost(): number | undefined {
      return this.cardInfo?.cost;
    },
    cardArt(): {name: CardName} {
      return {name: this.cardName as CardName};
    },
    level(): number {
      return calculateCardLevel(this.progress.timesPlayed || 0);
    },
    playsToNext(): number {
      return playsToNextLevel(this.progress.timesPlayed || 0);
    },
    availablePoints(): number {
      return getAvailablePoints(this.progress, this.cardType);
    },
    upgradeRows(): ReadonlyArray<UpgradeRow> {
      const defs = getCardUpgradesForType(this.cardType);
      const upgrades = this.progress.upgrades ?? {};
      return defs.map((def) => {
        const ranks = upgrades[def.id] ?? 0;
        const maxRank = getCardUpgradeMaxRank(def, this.cardCost);
        const isMaxed = ranks >= maxRank;
        const check = canPurchaseCardUpgrade(this.progress, def.id, this.cardType, this.cardCost);
        return {
          def,
          ranks,
          maxRank,
          isMaxed,
          canBuy: check.ok,
          lockReason: isMaxed || check.ok ? '' : (check.reason ?? 'Locked'),
        };
      });
    },
  },
});
</script>

<style scoped>
.rl-card-upgrade {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  border-left: 4px solid #4a4;
}

.rl-card-upgrade--ready {
  border-left-color: #7d7;
}

.rl-card-upgrade--mastered {
  border-left-color: #f4a460;
}

.rl-card-upgrade--banned {
  border-left-color: #a44;
  opacity: 0.85;
}

.rl-card-upgrade__art {
  align-self: center;
}

.rl-card-upgrade__details {
  min-width: 0;
}

.rl-card-upgrade__title {
  font-weight: bold;
  margin-bottom: 4px;
}

.rl-card-upgrade__meta {
  color: #aaa;
  font-size: 12px;
}

.rl-card-upgrade__mastered {
  color: #f4a460;
  font-size: 11px;
  margin-left: 6px;
}

.rl-card-upgrade__ban-label {
  color: #f88;
  font-size: 12px;
  margin-top: 2px;
}

.rl-card-upgrade__points {
  font-size: 13px;
  margin: 6px 0;
  font-weight: bold;
  color: #666;
}

.rl-card-upgrade__points--active {
  color: #7d7;
}

.rl-card-upgrade__list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 6px;
}

.rl-card-upgrade__row {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
}

.rl-card-upgrade__row-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.rl-card-upgrade__name {
  color: #ccc;
}

.rl-card-upgrade__name--owned {
  color: #7d7;
}

.rl-card-upgrade__rank {
  color: #888;
}

.rl-card-upgrade__cost,
.rl-card-upgrade__desc {
  color: #666;
}

.rl-card-upgrade__buy {
  flex-shrink: 0;
  padding: 3px 10px;
  border: none;
  border-radius: 3px;
  font-size: 11px;
  background: #f4a460;
  color: #000;
  cursor: pointer;
}

.rl-card-upgrade__buy:disabled {
  background: #444;
  color: #777;
  cursor: not-allowed;
}

.rl-card-upgrade__lock {
  color: #c88;
  font-size: 11px;
  padding-left: 2px;
}

.rl-card-upgrade__skip {
  align-self: flex-start;
  padding: 6px 14px;
  background: transparent;
  border: 1px solid #666;
  color: #aaa;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}
</style>
