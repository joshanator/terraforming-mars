<template>
  <div class="rl-stats-tab">
    <div class="rl-stats-tab__summary">
      <div>
        <span class="rl-stats-tab__label">Ascensions:</span>
        <strong class="rl-stats-tab__accent"> {{ profile.ascensionCount || 0 }}</strong>
      </div>
      <div>
        <span class="rl-stats-tab__label">Ascension Points:</span>
        <strong class="rl-stats-tab__accent"> {{ profile.ascensionPoints || 0 }}</strong>
        earned ({{ availableAscensionPoints }} available)
      </div>
    </div>

    <h3 class="rl-stats-tab__heading rl-stats-tab__heading--cycle">Current Ascension Stats</h3>
    <div class="rl-stats-tab__grid rl-stats-tab__grid--spaced">
      <div><span class="rl-stats-tab__label">Runs:</span> {{ cycleStats.totalRuns }}</div>
      <div><span class="rl-stats-tab__label">Wins:</span> {{ cycleStats.totalWins }}</div>
      <div><span class="rl-stats-tab__label">Losses:</span> {{ cycleStats.totalLosses }}</div>
      <div>
        <span class="rl-stats-tab__label">Win Streak:</span>
        {{ cycleStats.currentWinStreak }} (best {{ cycleStats.longestWinStreak }})
      </div>
      <div><span class="rl-stats-tab__label">Current XP:</span> {{ profile.totalXP || 0 }}</div>
      <div><span class="rl-stats-tab__label">Cards Played:</span> {{ cycleStats.totalCardsPlayed }}</div>
      <div><span class="rl-stats-tab__label">Tiles Placed:</span> {{ cycleStats.totalTilesPlaced }}</div>
      <div><span class="rl-stats-tab__label">Total VP:</span> {{ cycleStats.totalVP }}</div>
      <div><span class="rl-stats-tab__label">Highest VP:</span> {{ cycleStats.highestVP }}</div>
      <div v-if="cycleStats.fastestWin !== null">
        <span class="rl-stats-tab__label">Fastest Win:</span> Gen {{ cycleStats.fastestWin }}
      </div>
    </div>

    <h3 class="rl-stats-tab__heading rl-stats-tab__heading--lifetime">Full Game Stats (Lifetime)</h3>
    <div class="rl-stats-tab__grid">
      <div><span class="rl-stats-tab__label">Total Runs:</span> {{ lifetimeStats.totalRuns }}</div>
      <div><span class="rl-stats-tab__label">Wins:</span> {{ lifetimeStats.totalWins }}</div>
      <div><span class="rl-stats-tab__label">Losses:</span> {{ lifetimeStats.totalLosses }}</div>
      <div>
        <span class="rl-stats-tab__label">Win Streak:</span>
        {{ lifetimeStats.currentWinStreak }} (best {{ lifetimeStats.longestWinStreak }})
      </div>
      <div><span class="rl-stats-tab__label">Cards Played:</span> {{ lifetimeStats.totalCardsPlayed }}</div>
      <div><span class="rl-stats-tab__label">Tiles Placed:</span> {{ lifetimeStats.totalTilesPlaced }}</div>
      <div><span class="rl-stats-tab__label">Total VP:</span> {{ lifetimeStats.totalVP }}</div>
      <div><span class="rl-stats-tab__label">Highest VP:</span> {{ lifetimeStats.highestVP }}</div>
      <div v-if="lifetimeStats.fastestWin !== null">
        <span class="rl-stats-tab__label">Fastest Win:</span> Gen {{ lifetimeStats.fastestWin }}
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {
  RoguelikeProfile,
  ProfileStats,
  createProfileStats,
  getAvailableAscensionPoints,
} from '@/common/roguelike/Profile';

export default defineComponent({
  name: 'RoguelikeStatsTab',
  props: {
    profile: {
      type: Object as PropType<RoguelikeProfile>,
      required: true,
    },
  },
  computed: {
    availableAscensionPoints(): number {
      return getAvailableAscensionPoints(this.profile);
    },
    cycleStats(): ProfileStats {
      return this.profile.ascensionStats ?? createProfileStats();
    },
    lifetimeStats(): ProfileStats {
      return this.profile.stats ?? createProfileStats();
    },
  },
});
</script>

<style scoped>
.rl-stats-tab__summary {
  display: flex;
  gap: 24px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}

.rl-stats-tab__label {
  color: #aaa;
}

.rl-stats-tab__accent {
  color: #c9f;
}

.rl-stats-tab__heading {
  margin: 0 0 14px;
}

.rl-stats-tab__heading--cycle {
  color: #c9f;
}

.rl-stats-tab__heading--lifetime {
  color: #f4a460;
}

.rl-stats-tab__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.rl-stats-tab__grid--spaced {
  margin-bottom: 28px;
}
</style>
