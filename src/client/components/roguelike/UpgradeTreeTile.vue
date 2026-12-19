<template>
  <div class="upgrade-tile" :class="tileClass">
    <div class="upgrade-tile__header">
      <span class="upgrade-tile__name">{{ tile.name }}</span>
      <span v-if="state.maxLevel > 1" class="upgrade-tile__level">
        {{ state.level }} / {{ state.maxLevel }}
      </span>
    </div>

    <div v-if="state.maxLevel > 1" class="upgrade-tile__progress">
      <span
        v-for="n in state.maxLevel"
        :key="n"
        class="upgrade-tile__dot"
        :class="{'upgrade-tile__dot--filled': n <= state.level}"
      ></span>
    </div>

    <div v-if="state.currentBonus" class="upgrade-tile__bonus">
      {{ state.currentBonus }}
    </div>
    <div v-else class="upgrade-tile__preview">
      {{ state.nextDescription }}
    </div>

    <div class="upgrade-tile__footer">
      <span v-if="state.nextCost !== undefined" class="upgrade-tile__cost">
        {{ state.nextCost === 0 ? 'Free' : `${state.nextCost} pt${state.nextCost === 1 ? '' : 's'}` }}
      </span>
      <span v-else class="upgrade-tile__cost upgrade-tile__cost--empty">—</span>
      <button
        v-if="state.canUnlock"
        type="button"
        class="upgrade-tile__action"
        @click="unlock"
      >
        {{ state.level > 0 ? 'Upgrade' : 'Unlock' }}
      </button>
      <span v-else-if="state.isMaxed" class="upgrade-tile__status upgrade-tile__status--maxed">Maxed</span>
      <span v-else class="upgrade-tile__status upgrade-tile__status--locked">{{ state.lockReason ?? 'Locked' }}</span>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {UpgradeDisplayTile, UpgradeTileNodeState} from '@/common/roguelike/UpgradeTreeDisplay';
import {UpgradeNodeId} from '@/common/roguelike/UpgradeNode';

type UpgradeTileData = {
  tile: UpgradeDisplayTile;
  state: UpgradeTileNodeState;
};

export default defineComponent({
  name: 'UpgradeTreeTile',
  props: {
    nodeData: {
      type: Object as PropType<UpgradeTileData>,
      required: true,
    },
  },
  emits: ['unlock'],
  computed: {
    tile(): UpgradeDisplayTile {
      return this.nodeData.tile;
    },
    state(): UpgradeTileNodeState {
      return this.nodeData.state;
    },
    tileClass(): Record<string, boolean> {
      return {
        'upgrade-tile--maxed': this.state.isMaxed,
        'upgrade-tile--available': this.state.canUnlock,
        'upgrade-tile--owned': this.state.level > 0 && !this.state.isMaxed,
        'upgrade-tile--locked': this.state.level === 0 && !this.state.canUnlock,
      };
    },
  },
  methods: {
    unlock(): void {
      if (!this.state.nextNodeId) {
        return;
      }
      this.$emit('unlock', this.state.nextNodeId as UpgradeNodeId);
    },
  },
});
</script>

<style scoped>
.upgrade-tile {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 132px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 2px solid #444;
  background: rgba(0, 0, 0, 0.28);
  color: #e8e8e8;
  font-size: 13px;
  line-height: 1.35;
}

.upgrade-tile--available {
  border-color: #f4a460;
  box-shadow: 0 0 0 1px rgba(244, 164, 96, 0.2);
}

.upgrade-tile--owned {
  border-color: #5a8a5a;
  background: rgba(68, 120, 68, 0.1);
}

.upgrade-tile--maxed {
  border-color: #4a8a4a;
  background: rgba(68, 140, 68, 0.16);
}

.upgrade-tile--locked {
  opacity: 0.88;
}

.upgrade-tile__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.upgrade-tile__name {
  font-weight: 700;
  font-size: 14px;
  color: #f4f0e8;
}

.upgrade-tile__level {
  color: #aaa;
  font-size: 12px;
  white-space: nowrap;
}

.upgrade-tile__progress {
  display: flex;
  gap: 4px;
}

.upgrade-tile__dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #333;
  border: 1px solid #555;
}

.upgrade-tile__dot--filled {
  background: #7d7;
  border-color: #9d9;
}

.upgrade-tile__bonus {
  color: #8fd49a;
  min-height: 18px;
}

.upgrade-tile__preview {
  color: #aaa;
  min-height: 36px;
}

.upgrade-tile__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
}

.upgrade-tile__cost {
  color: #f4a460;
  font-weight: 600;
}

.upgrade-tile__cost--empty {
  color: #666;
}

.upgrade-tile__action {
  padding: 5px 14px;
  border: none;
  border-radius: 6px;
  background: #f4a460;
  color: #111;
  font-weight: 700;
  cursor: pointer;
}

.upgrade-tile__action:hover {
  background: #ffc080;
}

.upgrade-tile__status {
  color: #888;
  font-size: 12px;
  font-weight: 600;
  text-align: right;
  max-width: 130px;
  line-height: 1.25;
}

.upgrade-tile__status--maxed {
  color: #6fcf84;
}

.upgrade-tile__status--locked {
  color: #c88;
}
</style>
