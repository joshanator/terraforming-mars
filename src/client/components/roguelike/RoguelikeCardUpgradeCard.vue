<template>
  <div :style="'display: flex; flex-direction: column; gap: 10px; padding: 14px; background: rgba(255,255,255,0.05); border-radius: 6px; border-left: 4px solid #7d7;'">
    <div style="align-self: center;">
      <Card :card="cardArt" />
    </div>

    <div style="min-width: 0;">
      <div style="font-weight: bold; margin-bottom: 4px;">{{ cardName }}</div>
      <div style="color: #aaa; font-size: 12px;">
        Level {{ level }} | Played {{ progress.timesPlayed }}x
        <span> | {{ playsToNext }} play(s) to next level</span>
        <span v-if="progress.mastered" style="color: #f4a460; font-size: 11px; margin-left: 6px;">★ MASTERED</span>
      </div>
      <div style="font-size: 13px; margin: 6px 0; font-weight: bold; color: #7d7;">
        {{ availablePoints }} upgrade point(s) available
      </div>

      <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 6px;">
        <div v-for="def in upgradeDefs" :key="def.id" style="display: flex; flex-direction: column; gap: 3px; font-size: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <div>
              <span :style="upgradeRanks(def.id) > 0 ? 'color:#7d7;' : 'color:#ccc;'">{{ def.name }}</span>
              <span style="color: #888;"> ({{ upgradeRanks(def.id) }}/{{ upgradeMaxRank(def) }})</span>
              <span style="color: #666;"> · {{ def.pointCost }}pt</span>
              <span style="color: #666;" :title="def.description"> · {{ def.description }}</span>
            </div>
            <button
              :disabled="!canBuy(def)"
              @click="$emit('buy', def.id)"
              :style="'flex-shrink: 0; padding: 3px 10px; border: none; border-radius: 3px; font-size: 11px; ' + (canBuy(def) ? 'background: #f4a460; color: #000; cursor: pointer;' : 'background: #444; color: #777; cursor: not-allowed;')">
              {{ upgradeRanks(def.id) >= upgradeMaxRank(def) ? 'Maxed' : 'Buy' }}
            </button>
          </div>
          <div v-if="lockReason(def)" style="color: #c88; font-size: 11px; padding-left: 2px;">
            {{ lockReason(def) }}
          </div>
        </div>
      </div>
    </div>

    <button
      @click="$emit('skip')"
      style="align-self: flex-start; padding: 6px 14px; background: transparent; border: 1px solid #666; color: #aaa; border-radius: 4px; cursor: pointer; font-size: 12px;">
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
  },
  emits: ['buy', 'skip'],
  computed: {
    cardType(): CardType {
      return getCard(this.cardName as CardName)?.type ?? CardType.ACTIVE;
    },
    cardCost(): number | undefined {
      return getCard(this.cardName as CardName)?.cost;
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
    upgradeDefs(): ReadonlyArray<CardUpgradeDef> {
      return getCardUpgradesForType(this.cardType);
    },
  },
  methods: {
    upgradeRanks(upgradeId: string): number {
      return (this.progress.upgrades ?? {})[upgradeId] ?? 0;
    },
    upgradeMaxRank(def: CardUpgradeDef): number {
      return getCardUpgradeMaxRank(def, this.cardCost);
    },
    canBuy(def: CardUpgradeDef): boolean {
      return canPurchaseCardUpgrade(this.progress, def.id, this.cardType, this.cardCost).ok;
    },
    lockReason(def: CardUpgradeDef): string {
      if (this.upgradeRanks(def.id) >= getCardUpgradeMaxRank(def, this.cardCost)) {
        return '';
      }
      const result = canPurchaseCardUpgrade(this.progress, def.id, this.cardType, this.cardCost);
      return result.ok ? '' : (result.reason ?? 'Locked');
    },
  },
});
</script>
