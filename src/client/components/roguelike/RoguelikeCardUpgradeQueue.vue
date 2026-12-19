<template>
  <div class="rl-upgrade-queue">
    <div class="rl-upgrade-queue__header">
      <div>
        <h2 class="rl-upgrade-queue__title">Cards Ready for Upgrade</h2>
        <p class="rl-upgrade-queue__subtitle">
          {{ cards.length }} card{{ cards.length === 1 ? '' : 's' }} have upgrade points to spend.
          Buy upgrades below or skip cards you want to handle later on the Cards tab.
        </p>
      </div>
      <button
        type="button"
        class="rl-upgrade-queue__skip-all"
        @click="$emit('skip-all')"
      >
        Skip All &amp; Continue to Profile
      </button>
    </div>

    <div class="rl-upgrade-queue__controls">
      <label class="rl-upgrade-queue__control-label">
        Min upgrade pts
        <input
          v-model.number="minUpgradePoints"
          type="number"
          min="1"
          step="1"
          class="rl-upgrade-queue__number-input"
        >
      </label>
      <label class="rl-upgrade-queue__control-label">
        Sort
        <select v-model="sortOrder" class="rl-upgrade-queue__select">
          <option value="points_desc">Upgrade points (high → low)</option>
          <option value="points_asc">Upgrade points (low → high)</option>
          <option value="name_asc">Card name (A → Z)</option>
        </select>
      </label>
      <span class="rl-upgrade-queue__count">
        Showing {{ filteredCards.length }} of {{ cards.length }} card{{ cards.length === 1 ? '' : 's' }}
      </span>
      <button
        v-if="effectiveMinPoints > 1"
        type="button"
        class="rl-upgrade-queue__reset-btn"
        @click="minUpgradePoints = 1"
      >
        Reset filter
      </button>
    </div>

    <div v-if="filteredCards.length > 0" class="rl-upgrade-queue__grid">
      <RoguelikeCardUpgradeCard
        v-for="entry in filteredCards"
        :key="entry.cardName"
        :card-name="entry.cardName"
        :progress="entry.progress"
        @buy="$emit('buy', entry.cardName, $event)"
        @skip="$emit('skip', entry.cardName)"
      />
    </div>
    <p v-else class="rl-upgrade-queue__empty">
      No cards have at least {{ effectiveMinPoints }} available upgrade point{{ effectiveMinPoints === 1 ? '' : 's' }}.
    </p>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import RoguelikeCardUpgradeCard from '@/client/components/roguelike/RoguelikeCardUpgradeCard.vue';
import {CardProgressEntry} from '@/common/roguelike/CardUpgradeQueue';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {getCard} from '@/client/cards/ClientCardManifest';
import {getAvailablePoints} from '@/common/roguelike/CardUpgrade';

export default defineComponent({
  name: 'RoguelikeCardUpgradeQueue',
  components: {RoguelikeCardUpgradeCard},
  props: {
    cards: {
      type: Array as PropType<ReadonlyArray<CardProgressEntry>>,
      required: true,
    },
  },
  emits: ['buy', 'skip', 'skip-all'],
  data() {
    return {
      minUpgradePoints: 1,
      sortOrder: 'points_desc' as 'points_desc' | 'points_asc' | 'name_asc',
    };
  },
  computed: {
    effectiveMinPoints(): number {
      const val = Number(this.minUpgradePoints);
      if (!Number.isFinite(val) || val < 1) {
        return 1;
      }
      return Math.floor(val);
    },
    filteredCards(): ReadonlyArray<CardProgressEntry> {
      const minPts = this.effectiveMinPoints;
      const withPts = this.cards
        .map((entry) => {
          const cardType = getCard(entry.cardName as CardName)?.type ?? CardType.ACTIVE;
          return {
            entry,
            points: getAvailablePoints(entry.progress, cardType),
          };
        })
        .filter((item) => item.points >= minPts);

      if (this.sortOrder === 'points_asc') {
        withPts.sort((a, b) => a.points !== b.points ? a.points - b.points : a.entry.cardName.localeCompare(b.entry.cardName));
      } else if (this.sortOrder === 'name_asc') {
        withPts.sort((a, b) => a.entry.cardName.localeCompare(b.entry.cardName));
      } else {
        withPts.sort((a, b) => {
          if (b.points !== a.points) {
            return b.points - a.points;
          }
          return (b.entry.progress.timesPlayed || 0) - (a.entry.progress.timesPlayed || 0);
        });
      }
      return withPts.map((item) => item.entry);
    },
  },
});
</script>

<style scoped>
.rl-upgrade-queue__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.rl-upgrade-queue__title {
  color: #f4a460;
  margin: 0 0 8px;
}

.rl-upgrade-queue__subtitle {
  color: #aaa;
  margin: 0;
  max-width: 560px;
}

.rl-upgrade-queue__skip-all {
  padding: 10px 18px;
  background: transparent;
  border: 1px solid #666;
  color: #ddd;
  border-radius: 4px;
  cursor: pointer;
  font-weight: bold;
}

.rl-upgrade-queue__skip-all:hover {
  border-color: #f4a460;
  color: #fff;
}

.rl-upgrade-queue__controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
}

.rl-upgrade-queue__control-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #ccc;
  font-size: 13px;
}

.rl-upgrade-queue__number-input {
  width: 64px;
  padding: 5px 8px;
  background: #141428;
  color: #fff;
  border: 1px solid #555;
  border-radius: 4px;
  font-size: 13px;
}

.rl-upgrade-queue__select {
  padding: 5px 8px;
  background: #141428;
  color: #fff;
  border: 1px solid #555;
  border-radius: 4px;
  font-size: 13px;
}

.rl-upgrade-queue__count {
  color: #999;
  font-size: 13px;
}

.rl-upgrade-queue__reset-btn {
  padding: 4px 10px;
  background: transparent;
  border: 1px solid #666;
  color: #f4a460;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
}

.rl-upgrade-queue__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-items: start;
}

.rl-upgrade-queue__empty {
  color: #aaa;
  padding: 16px 0;
}
</style>
