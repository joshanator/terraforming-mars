<template>
  <div class="rl-ascension-tab">
    <h3 class="rl-ascension-tab__title">Ascension Tree</h3>

    <div class="rl-ascension-tab__progress-box">
      <div class="rl-ascension-tab__progress-header">
        <div class="rl-ascension-tab__progress-title">Ascension Point Progress</div>
        <div class="rl-ascension-tab__meta">
          {{ ascensionProgress.earned }} point(s) earned this cycle
          <span v-if="pendingPoints >= 1"> · bank when you Ascend</span>
        </div>
      </div>
      <div class="rl-ascension-tab__progress-sub">
        <span>{{ ascensionProgress.xpIntoCurrent }} / {{ ascensionProgress.xpForNext }} cycle XP</span>
        <span class="rl-ascension-tab__accent">{{ ascensionProgress.xpToNext }} XP to next point</span>
      </div>
      <div class="rl-ascension-tab__bar-track">
        <div class="rl-ascension-tab__bar-fill" :style="{width: progressPercent + '%'}"></div>
      </div>
      <div class="rl-ascension-tab__progress-note">
        Point {{ ascensionProgress.earned + 1 }} costs {{ ascensionProgress.xpForNext }} cycle XP
        (each point costs more than the last, starting at 1000).
        Cycle XP is profile XP gained since your last ascension ({{ ascensionProgress.totalXP }} this cycle).
      </div>
    </div>

    <div v-if="!ascensionTreeAvailable" class="rl-ascension-tab__locked">
      🔒 Ascension is locked. Buy the <strong class="rl-ascension-tab__highlight">Ascension Protocol</strong> node in the Upgrades tab to unlock this tree.
    </div>

    <div v-else>
      <p class="rl-ascension-tab__description">
        Ascension points are earned by <strong class="rl-ascension-tab__accent">ascending</strong>. Ascending converts the XP
        you've accumulated this cycle into permanent points and resets the rest of your profile (XP, upgrade tree,
        banned cards and per-card progress). Your ascension tree and lifetime stats are kept.
        Spend points on permanent buffs and difficulty modifiers (difficulty nodes increase your XP multiplier).
        When you ascend, the ascension points earned that cycle are compared to your record; your best single
        ascend haul grants a permanent XP multiplier on future runs (pending points this cycle do not count until you ascend).
      </p>

      <div class="rl-ascension-tab__stats-row">
        <div class="rl-ascension-tab__accent-bold">{{ availableAscensionPoints }} ascension point(s) available</div>
        <div class="rl-ascension-tab__meta">Ascensions: {{ profile.ascensionCount || 0 }}</div>
        <div class="rl-ascension-tab__multiplier">Current run XP multiplier: x{{ runXPMultiplier.toFixed(2) }}</div>
        <div v-if="highestRecord > 0" class="rl-ascension-tab__meta">
          Best ascension record: {{ highestRecord }} pt(s)
          (x{{ highestRecordMultiplier.toFixed(2) }} XP)
        </div>
        <div v-if="pendingPoints > highestRecord" class="rl-ascension-tab__new-record">
          This cycle: {{ pendingPoints }} pt(s) pending — new record if you ascend now
        </div>
      </div>

      <div class="rl-ascension-tab__action-box">
        <button
          type="button"
          class="rl-ascension-tab__ascend-btn"
          :disabled="!canAscendNow"
          @click="$emit('ascend')"
        >
          Ascend
        </button>
        <div v-if="!ascensionUnlocked" class="rl-ascension-tab__warn">
          🔒 Buy the <strong>Ascension Protocol</strong> upgrade again (Upgrades tab) to ascend.
        </div>
        <div v-else-if="pendingPoints >= 1" class="rl-ascension-tab__accent">
          Ascending now banks <strong>{{ pendingPoints }}</strong> ascension point(s).
        </div>
        <div v-else class="rl-ascension-tab__meta">
          Earn at least 1 ascension point this cycle before you can ascend.
        </div>
      </div>

      <AscensionTreeView
        :unlocked-node-ids="unlockedAscensionNodes"
        :available-points="availableAscensionPoints"
        @unlock="(nodeId) => $emit('unlock', nodeId)"
      />
    </div>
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
.rl-ascension-tab__title {
  color: #f4a460;
  margin: 0 0 16px;
}

.rl-ascension-tab__progress-box {
  margin-bottom: 20px;
  padding: 16px;
  background: rgba(140, 200, 255, 0.08);
  border: 1px solid rgba(140, 200, 255, 0.35);
  border-radius: 8px;
}

.rl-ascension-tab__progress-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 10px;
}

.rl-ascension-tab__progress-title {
  color: #c9f;
  font-weight: bold;
  font-size: 15px;
}

.rl-ascension-tab__progress-sub {
  display: flex;
  justify-content: space-between;
  color: #aaa;
  font-size: 13px;
  margin-bottom: 6px;
  gap: 8px;
  flex-wrap: wrap;
}

.rl-ascension-tab__bar-track {
  width: 100%;
  height: 10px;
  background: #333;
  border-radius: 5px;
  overflow: hidden;
}

.rl-ascension-tab__bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #6ab7ff, #c9f);
}

.rl-ascension-tab__progress-note {
  color: #888;
  font-size: 12px;
  margin-top: 8px;
}

.rl-ascension-tab__locked {
  padding: 20px;
  background: rgba(0, 0, 0, 0.3);
  border: 2px dashed #555;
  border-radius: 8px;
  color: #aaa;
}

.rl-ascension-tab__highlight {
  color: #f4a460;
}

.rl-ascension-tab__description {
  color: #aaa;
  margin: 0 0 12px;
}

.rl-ascension-tab__stats-row {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.rl-ascension-tab__accent {
  color: #c9f;
  font-weight: 600;
}

.rl-ascension-tab__accent-bold {
  color: #c9f;
  font-weight: bold;
}

.rl-ascension-tab__meta {
  color: #aaa;
  font-size: 13px;
}

.rl-ascension-tab__multiplier {
  color: #8cf;
}

.rl-ascension-tab__new-record {
  color: #7d7;
  font-size: 13px;
}

.rl-ascension-tab__action-box {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
  padding: 14px 16px;
  background: rgba(140, 200, 255, 0.08);
  border: 1px solid #c9f;
  border-radius: 8px;
  flex-wrap: wrap;
}

.rl-ascension-tab__ascend-btn {
  padding: 10px 22px;
  border: none;
  border-radius: 4px;
  font-weight: bold;
  background: #c9f;
  color: #000;
  cursor: pointer;
}

.rl-ascension-tab__ascend-btn:disabled {
  background: #444;
  color: #888;
  cursor: not-allowed;
}

.rl-ascension-tab__warn {
  color: #f4a460;
  font-size: 13px;
}
</style>
