<template>
  <div class="rl-ascension-tab">
    <div class="rl-ascension-tab__hero">
      <div class="rl-ascension-tab__hero-left">
        <div class="rl-ascension-tab__eyebrow">✦ CELESTIAL PRESTIGE</div>
        <h3 class="rl-ascension-tab__title">Ascension Constellation</h3>
        <div class="rl-ascension-tab__kpi-grid">
          <div class="rl-ascension-tab__kpi rl-ascension-tab__kpi--ap">
            <span class="rl-ascension-tab__kpi-label">Available AP</span>
            <strong class="rl-ascension-tab__kpi-val">◆ {{ availableAscensionPoints }}</strong>
          </div>
          <div class="rl-ascension-tab__kpi">
            <span class="rl-ascension-tab__kpi-label">Run XP Mult</span>
            <strong class="rl-ascension-tab__kpi-val rl-ascension-tab__kpi-val--blue">x{{ runXPMultiplier.toFixed(2) }}</strong>
          </div>
          <div class="rl-ascension-tab__kpi">
            <span class="rl-ascension-tab__kpi-label">Ascensions</span>
            <strong class="rl-ascension-tab__kpi-val">{{ profile.ascensionCount || 0 }}</strong>
          </div>
          <div class="rl-ascension-tab__kpi">
            <span class="rl-ascension-tab__kpi-label">Best Haul</span>
            <strong class="rl-ascension-tab__kpi-val rl-ascension-tab__kpi-val--gold">
              {{ highestRecord > 0 ? highestRecord + ' AP (x' + highestRecordMultiplier.toFixed(2) + ')' : '—' }}
            </strong>
          </div>
        </div>
      </div>

      <div class="rl-ascension-tab__hero-right">
        <button
          type="button"
          class="rl-ascension-tab__ascend-btn"
          :class="{'rl-ascension-tab__ascend-btn--ready': canAscendNow}"
          :disabled="!canAscendNow"
          @click="$emit('ascend')"
        >
          ✨ Ascend{{ pendingPoints >= 1 ? ' (+' + pendingPoints + ' AP)' : '' }}
        </button>
        <div v-if="!ascensionTreeAvailable" class="rl-ascension-tab__status-note">
          🔒 Buy <strong>Ascension Protocol</strong> in Upgrades first
        </div>
        <div v-else-if="!ascensionUnlocked" class="rl-ascension-tab__status-note rl-ascension-tab__status-note--warn">
          🔒 Re-buy <strong>Ascension Protocol</strong> to ascend
        </div>
        <div v-else-if="pendingPoints > highestRecord" class="rl-ascension-tab__status-note rl-ascension-tab__status-note--record">
          🏆 New best haul record if you ascend now!
        </div>
        <div v-else-if="pendingPoints >= 1" class="rl-ascension-tab__status-note rl-ascension-tab__status-note--ready">
          Banks <strong>{{ pendingPoints }} AP</strong> &amp; resets cycle upgrades
        </div>
        <div v-else class="rl-ascension-tab__status-note">
          Earn 1+ AP this cycle to ascend
        </div>
      </div>
    </div>

    <div class="rl-ascension-tab__progress-box">
      <div class="rl-ascension-tab__progress-sub">
        <span>
          <strong class="rl-ascension-tab__accent">{{ ascensionProgress.earned }} AP</strong> earned this cycle
          · {{ ascensionProgress.xpIntoCurrent }} / {{ ascensionProgress.xpForNext }} XP toward next AP
        </span>
        <span class="rl-ascension-tab__accent">{{ ascensionProgress.xpToNext }} XP to next point</span>
      </div>
      <div class="rl-ascension-tab__bar-track">
        <div class="rl-ascension-tab__bar-fill" :style="{width: progressPercent + '%'}"></div>
      </div>
      <details class="rl-ascension-tab__rules">
        <summary>How Ascension works</summary>
        <p>
          Ascending converts your cycle XP ({{ ascensionProgress.totalXP }} XP this cycle) into permanent Ascension Points
          and resets your main upgrade tree, bans, and per-card progress while keeping your Ascension Tree, Unlocks Codex,
          and lifetime stats. Difficulty Challenges add run modifiers in exchange for multiplicative XP boosts, and your
          highest single-ascend AP haul grants a permanent XP multiplier on all future runs.
        </p>
      </details>
    </div>

    <div v-if="!ascensionTreeAvailable" class="rl-ascension-tab__locked">
      🔒 Ascension is locked. Reach profile level 6 and claim the
      <strong class="rl-ascension-tab__highlight">Ascension Protocol</strong> node in the Upgrades tab to unlock this constellation.
    </div>

    <AscensionTreeView
      v-else
      :unlocked-node-ids="unlockedAscensionNodes"
      :available-points="availableAscensionPoints"
      @unlock="(nodeId) => $emit('unlock', nodeId)"
    />
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import AscensionTreeView from '@/client/components/roguelike/AscensionTreeView.vue';
import {
  RoguelikeProfile,
  getAvailableAscensionPoints,
  getHighestAscensionPointsRecord,
  getPendingAscensionPoints,
  getProfileAscensionCycleXP,
  getProfileHighestAscensionRecordXPMultiplier,
  isAscensionTreeAvailable,
  isAscensionUnlocked,
} from '@/common/roguelike/Profile';
import {getAscensionPointProgress} from '@/common/roguelike/AscensionPoints';
import {AscensionNodeId, getAscensionXPMultiplier} from '@/common/roguelike/AscensionTree';
import {calculateUpgradeBonuses} from '@/common/roguelike/UpgradeTreeState';

export default defineComponent({
  name: 'RoguelikeAscensionTab',
  components: {AscensionTreeView},
  props: {
    profile: {
      type: Object as PropType<RoguelikeProfile>,
      required: true,
    },
  },
  emits: ['ascend', 'unlock'],
  computed: {
    unlockedAscensionNodes(): ReadonlyArray<AscensionNodeId> {
      return this.profile.ascensionTree?.unlockedNodes ?? [];
    },
    availableAscensionPoints(): number {
      return getAvailableAscensionPoints(this.profile);
    },
    pendingPoints(): number {
      return getPendingAscensionPoints(this.profile);
    },
    ascensionUnlocked(): boolean {
      return isAscensionUnlocked(this.profile);
    },
    ascensionTreeAvailable(): boolean {
      return isAscensionTreeAvailable(this.profile);
    },
    canAscendNow(): boolean {
      return this.ascensionUnlocked && this.pendingPoints >= 1;
    },
    ascensionProgress() {
      return getAscensionPointProgress(getProfileAscensionCycleXP(this.profile));
    },
    progressPercent(): number {
      if (this.ascensionProgress.xpForNext <= 0) {
        return 0;
      }
      return Math.min(100, Math.round(100 * this.ascensionProgress.xpIntoCurrent / this.ascensionProgress.xpForNext));
    },
    highestRecord(): number {
      return getHighestAscensionPointsRecord(this.profile);
    },
    highestRecordMultiplier(): number {
      return getProfileHighestAscensionRecordXPMultiplier(this.profile);
    },
    runXPMultiplier(): number {
      const ascensionMult = getAscensionXPMultiplier(this.unlockedAscensionNodes);
      const upgradeMult = calculateUpgradeBonuses(this.profile.upgradeTree).xpMultiplier;
      return ascensionMult * this.highestRecordMultiplier * upgradeMult;
    },
  },
});
</script>

<style scoped>
.rl-ascension-tab {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rl-ascension-tab__hero {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 18px 20px;
  border-radius: 14px;
  background:
    radial-gradient(circle at 12% 20%, rgba(139, 92, 246, 0.22), transparent 52%),
    radial-gradient(circle at 88% 80%, rgba(56, 189, 248, 0.16), transparent 52%),
    linear-gradient(160deg, rgba(20, 24, 44, 0.96), rgba(10, 14, 26, 0.98));
  border: 1px solid rgba(167, 139, 250, 0.35);
}

.rl-ascension-tab__hero-left {
  flex: 1;
  min-width: 260px;
}

.rl-ascension-tab__eyebrow {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.4px;
  color: #c4b5fd;
  margin-bottom: 2px;
}

.rl-ascension-tab__title {
  color: #fff;
  font-size: 22px;
  margin: 0 0 12px;
}

.rl-ascension-tab__kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
  gap: 8px;
}

.rl-ascension-tab__kpi {
  padding: 8px 11px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rl-ascension-tab__kpi--ap {
  background: rgba(139, 92, 246, 0.16);
  border-color: rgba(167, 139, 250, 0.45);
}

.rl-ascension-tab__kpi-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: #94a3b8;
  font-weight: 700;
}

.rl-ascension-tab__kpi-val {
  font-size: 15px;
  color: #f8fafc;
}

.rl-ascension-tab__kpi-val--blue {
  color: #7dd3fc;
}

.rl-ascension-tab__kpi-val--gold {
  color: #fde68a;
  font-size: 13px;
}

.rl-ascension-tab__hero-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.rl-ascension-tab__ascend-btn {
  padding: 12px 24px;
  border-radius: 10px;
  border: 1px solid rgba(167, 139, 250, 0.35);
  background: rgba(100, 116, 139, 0.25);
  color: #94a3b8;
  font-size: 15px;
  font-weight: 800;
  cursor: not-allowed;
  transition: transform 0.15s ease, box-shadow 0.15s ease, filter 0.15s ease;
}

.rl-ascension-tab__ascend-btn--ready {
  background: linear-gradient(90deg, #7c3aed, #a855f7, #38bdf8);
  border-color: #e9d5ff;
  color: #fff;
  cursor: pointer;
  box-shadow: 0 0 24px rgba(168, 85, 247, 0.45);
}

.rl-ascension-tab__ascend-btn--ready:hover {
  transform: translateY(-2px);
  filter: brightness(1.1);
}

.rl-ascension-tab__status-note {
  font-size: 12px;
  color: #94a3b8;
  text-align: right;
}

.rl-ascension-tab__status-note--warn {
  color: #fca5a5;
}

.rl-ascension-tab__status-note--ready {
  color: #c4b5fd;
}

.rl-ascension-tab__status-note--record {
  color: #86efac;
  font-weight: 700;
}

.rl-ascension-tab__progress-box {
  padding: 12px 16px;
  background: rgba(18, 24, 42, 0.75);
  border: 1px solid rgba(125, 211, 252, 0.24);
  border-radius: 10px;
}

.rl-ascension-tab__progress-sub {
  display: flex;
  justify-content: space-between;
  color: #cbd5e1;
  font-size: 12.5px;
  margin-bottom: 6px;
  gap: 8px;
  flex-wrap: wrap;
}

.rl-ascension-tab__bar-track {
  width: 100%;
  height: 9px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  overflow: hidden;
}

.rl-ascension-tab__bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #a855f7, #f59e0b);
  transition: width 0.25s ease;
}

.rl-ascension-tab__rules {
  margin-top: 8px;
  font-size: 12px;
  color: #94a3b8;
}

.rl-ascension-tab__rules summary {
  cursor: pointer;
  color: #7dd3fc;
  font-weight: 600;
}

.rl-ascension-tab__rules p {
  margin: 6px 0 0;
  line-height: 1.45;
}

.rl-ascension-tab__accent {
  color: #c4b5fd;
  font-weight: 700;
}

.rl-ascension-tab__locked {
  padding: 24px;
  background: rgba(8, 12, 24, 0.7);
  border: 2px dashed rgba(148, 163, 184, 0.35);
  border-radius: 12px;
  color: #cbd5e1;
  text-align: center;
}

.rl-ascension-tab__highlight {
  color: #f4a460;
}
</style>
