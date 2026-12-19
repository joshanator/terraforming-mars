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

    <div v-if="recentRuns.length > 0" class="rl-stats-tab__history">
      <h3 class="rl-stats-tab__heading rl-stats-tab__heading--history">Recent Runs (Last {{ recentRuns.length }})</h3>
      <div class="rl-stats-tab__table-wrap">
        <table class="rl-stats-tab__table">
          <thead>
            <tr>
              <th>Result</th>
              <th>Board</th>
              <th>Corp</th>
              <th>VP</th>
              <th>Gens</th>
              <th>Contracts</th>
              <th>Relics</th>
              <th>XP</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(run, idx) in recentRuns" :key="run.timestamp + '-' + idx">
              <td>
                <span
                  class="rl-stats-tab__badge"
                  :class="run.won ? 'rl-stats-tab__badge--win' : (run.aborted ? 'rl-stats-tab__badge--abort' : 'rl-stats-tab__badge--loss')"
                >
                  {{ run.won ? 'WIN' : (run.aborted ? 'ABORT' : 'LOSS') }}
                </span>
              </td>
              <td>{{ run.boardName }}</td>
              <td>{{ run.corporationName }}</td>
              <td>{{ run.finalVP }}</td>
              <td>{{ run.generations }}</td>
              <td>{{ run.contractsCompleted }}/{{ run.contractsTotal }}</td>
              <td>{{ run.relics.length }}</td>
              <td class="rl-stats-tab__xp">+{{ run.xpEarned }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {
  RoguelikeProfile,
  ProfileStats,
  RunHistoryEntry,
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
    recentRuns(): RunHistoryEntry[] {
      return this.profile.runHistory ?? [];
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

.rl-stats-tab__heading--history {
  color: #8cf;
  margin-top: 28px;
}

.rl-stats-tab__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.rl-stats-tab__grid--spaced {
  margin-bottom: 28px;
}

.rl-stats-tab__table-wrap {
  overflow-x: auto;
}

.rl-stats-tab__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.rl-stats-tab__table th,
.rl-stats-tab__table td {
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  white-space: nowrap;
}

.rl-stats-tab__table th {
  color: #aaa;
  font-weight: 600;
}

.rl-stats-tab__badge {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
}

.rl-stats-tab__badge--win {
  background: rgba(125, 221, 125, 0.22);
  color: #7d7;
}

.rl-stats-tab__badge--loss {
  background: rgba(238, 136, 136, 0.2);
  color: #e88;
}

.rl-stats-tab__badge--abort {
  background: rgba(200, 180, 100, 0.2);
  color: #dd8;
}

.rl-stats-tab__xp {
  color: #f4a460;
  font-weight: 600;
}
</style>
