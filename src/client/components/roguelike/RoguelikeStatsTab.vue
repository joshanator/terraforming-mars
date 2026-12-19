<template>
  <div class="rl-stats-tab">
    <div class="rl-stats-tab__banner">
      <div class="rl-stats-tab__banner-card">
        <span class="rl-stats-tab__kpi-label">Ascensions</span>
        <strong class="rl-stats-tab__kpi-val rl-stats-tab__kpi-val--purple">{{ profile.ascensionCount || 0 }}</strong>
      </div>
      <div class="rl-stats-tab__banner-card">
        <span class="rl-stats-tab__kpi-label">Ascension Points</span>
        <strong class="rl-stats-tab__kpi-val rl-stats-tab__kpi-val--purple">
          {{ profile.ascensionPoints || 0 }}
          <span class="rl-stats-tab__kpi-sub">({{ availableAscensionPoints }} avail)</span>
        </strong>
      </div>
      <div class="rl-stats-tab__banner-card">
        <span class="rl-stats-tab__kpi-label">Lifetime Win Rate</span>
        <strong class="rl-stats-tab__kpi-val rl-stats-tab__kpi-val--green">{{ lifetimeWinRate }}%</strong>
      </div>
      <div class="rl-stats-tab__banner-card">
        <span class="rl-stats-tab__kpi-label">Highest VP</span>
        <strong class="rl-stats-tab__kpi-val rl-stats-tab__kpi-val--gold">{{ lifetimeStats.highestVP }}</strong>
      </div>
      <div v-if="lifetimeStats.fastestWin !== null" class="rl-stats-tab__banner-card">
        <span class="rl-stats-tab__kpi-label">Fastest Win</span>
        <strong class="rl-stats-tab__kpi-val rl-stats-tab__kpi-val--blue">Gen {{ lifetimeStats.fastestWin }}</strong>
      </div>
    </div>

    <section class="rl-stats-tab__section">
      <h3 class="rl-stats-tab__heading rl-stats-tab__heading--cycle">✨ Current Ascension Cycle</h3>
      <div class="rl-stats-tab__grid">
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Runs</span>
          <strong>{{ cycleStats.totalRuns }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Wins / Losses</span>
          <strong>
            <span class="rl-stats-tab__win">{{ cycleStats.totalWins }}</span> /
            <span class="rl-stats-tab__loss">{{ cycleStats.totalLosses }}</span>
          </strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Win Rate</span>
          <strong>{{ cycleWinRate }}%</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Win Streak</span>
          <strong>{{ cycleStats.currentWinStreak }} <span class="rl-stats-tab__sub">(best {{ cycleStats.longestWinStreak }})</span></strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Current XP</span>
          <strong>{{ profile.totalXP || 0 }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Cards Played</span>
          <strong>{{ cycleStats.totalCardsPlayed }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Tiles Placed</span>
          <strong>{{ cycleStats.totalTilesPlaced }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Highest VP</span>
          <strong>{{ cycleStats.highestVP }}</strong>
        </div>
      </div>
    </section>

    <section class="rl-stats-tab__section">
      <h3 class="rl-stats-tab__heading rl-stats-tab__heading--lifetime">🏆 Lifetime Career Stats</h3>
      <div class="rl-stats-tab__grid">
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Total Runs</span>
          <strong>{{ lifetimeStats.totalRuns }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Wins / Losses</span>
          <strong>
            <span class="rl-stats-tab__win">{{ lifetimeStats.totalWins }}</span> /
            <span class="rl-stats-tab__loss">{{ lifetimeStats.totalLosses }}</span>
          </strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Best Streak</span>
          <strong>{{ lifetimeStats.longestWinStreak }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Cards Played</span>
          <strong>{{ lifetimeStats.totalCardsPlayed }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Tiles Placed</span>
          <strong>{{ lifetimeStats.totalTilesPlaced }}</strong>
        </div>
        <div class="rl-stats-tab__metric">
          <span class="rl-stats-tab__label">Total VP</span>
          <strong>{{ lifetimeStats.totalVP }}</strong>
        </div>
      </div>
    </section>

    <section v-if="recentRuns.length > 0" class="rl-stats-tab__section">
      <h3 class="rl-stats-tab__heading rl-stats-tab__heading--history">📋 Recent Runs (Last {{ recentRuns.length }})</h3>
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
    </section>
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
    cycleWinRate(): number {
      return this.cycleStats.totalRuns > 0 ?
        Math.round((this.cycleStats.totalWins / this.cycleStats.totalRuns) * 100) :
        0;
    },
    lifetimeWinRate(): number {
      return this.lifetimeStats.totalRuns > 0 ?
        Math.round((this.lifetimeStats.totalWins / this.lifetimeStats.totalRuns) * 100) :
        0;
    },
    recentRuns(): RunHistoryEntry[] {
      return this.profile.runHistory ?? [];
    },
  },
});
</script>

<style scoped>
.rl-stats-tab {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.rl-stats-tab__banner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.rl-stats-tab__banner-card {
  padding: 12px 14px;
  border-radius: 10px;
  background: linear-gradient(155deg, rgba(24, 30, 50, 0.92), rgba(14, 18, 32, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.22);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.rl-stats-tab__kpi-label {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.7px;
  text-transform: uppercase;
  color: #94a3b8;
}

.rl-stats-tab__kpi-val {
  font-size: 20px;
  color: #f8fafc;
}

.rl-stats-tab__kpi-val--purple {
  color: #c4b5fd;
}

.rl-stats-tab__kpi-val--green {
  color: #86efac;
}

.rl-stats-tab__kpi-val--gold {
  color: #fde68a;
}

.rl-stats-tab__kpi-val--blue {
  color: #7dd3fc;
}

.rl-stats-tab__kpi-sub {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
}

.rl-stats-tab__section {
  padding: 16px;
  border-radius: 12px;
  background: rgba(18, 24, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.rl-stats-tab__heading {
  margin: 0 0 12px;
  font-size: 15px;
}

.rl-stats-tab__heading--cycle {
  color: #c4b5fd;
}

.rl-stats-tab__heading--lifetime {
  color: #f4a460;
}

.rl-stats-tab__heading--history {
  color: #7dd3fc;
}

.rl-stats-tab__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.rl-stats-tab__metric {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 14px;
  color: #f8fafc;
}

.rl-stats-tab__label {
  font-size: 11px;
  color: #94a3b8;
}

.rl-stats-tab__sub {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 500;
}

.rl-stats-tab__win {
  color: #86efac;
}

.rl-stats-tab__loss {
  color: #fca5a5;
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
  color: #94a3b8;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.rl-stats-tab__badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.rl-stats-tab__badge--win {
  background: rgba(34, 197, 94, 0.22);
  color: #86efac;
  border: 1px solid rgba(74, 222, 128, 0.45);
}

.rl-stats-tab__badge--loss {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
  border: 1px solid rgba(248, 113, 113, 0.45);
}

.rl-stats-tab__badge--abort {
  background: rgba(245, 158, 11, 0.2);
  color: #fde68a;
  border: 1px solid rgba(251, 191, 36, 0.45);
}

.rl-stats-tab__xp {
  color: #fde68a;
  font-weight: 700;
}
</style>
