<template>
  <div class="upgrade-tree-view">
    <section
      v-for="section in sections"
      :key="section.category"
      class="upgrade-tree-view__section"
    >
      <div class="upgrade-tree-view__section-header">
        <h4 class="upgrade-tree-view__section-title">{{ section.title }}</h4>
        <span v-if="sectionSummary(section)" class="upgrade-tree-view__section-summary">
          {{ sectionSummary(section) }}
        </span>
      </div>
      <p v-if="section.description" class="upgrade-tree-view__section-desc">
        {{ section.description }}
      </p>
      <div class="upgrade-tree-view__grid">
        <UpgradeTreeTile
          v-for="tile in section.tiles"
          :key="tile.id"
          :node-data="tileNodeData(tile)"
          @unlock="onUnlock"
        />
      </div>
    </section>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import UpgradeTreeTile from '@/client/components/roguelike/UpgradeTreeTile.vue';
import {
  getUpgradeDisplaySections,
  getUpgradeTileNodeState,
  UpgradeDisplaySection,
  UpgradeDisplayTile,
} from '@/common/roguelike/UpgradeTreeDisplay';
import {UpgradeNodeId} from '@/common/roguelike/UpgradeNode';

export default defineComponent({
  name: 'UpgradeTreeView',
  components: {UpgradeTreeTile},
  props: {
    unlockedNodeIds: {
      type: Array as PropType<ReadonlyArray<UpgradeNodeId>>,
      required: true,
    },
    availablePoints: {
      type: Number,
      required: true,
    },
    profileLevel: {
      type: Number,
      required: true,
    },
  },
  emits: ['unlock'],
  computed: {
    unlockedNodes(): Set<UpgradeNodeId> {
      return new Set(this.unlockedNodeIds);
    },
    sections(): ReadonlyArray<UpgradeDisplaySection> {
      return getUpgradeDisplaySections();
    },
  },
  methods: {
    tileNodeData(tile: UpgradeDisplayTile) {
      return {
        tile,
        state: getUpgradeTileNodeState(tile, this.unlockedNodes, this.availablePoints, this.profileLevel),
      };
    },
    sectionSummary(section: UpgradeDisplaySection): string {
      let owned = 0;
      let maxed = 0;
      let available = 0;
      for (const tile of section.tiles) {
        const state = getUpgradeTileNodeState(tile, this.unlockedNodes, this.availablePoints, this.profileLevel);
        if (state.level > 0) {
          owned++;
        }
        if (state.isMaxed) {
          maxed++;
        }
        if (state.canUnlock) {
          available++;
        }
      }
      const parts: string[] = [];
      if (available > 0) {
        parts.push(`${available} ready`);
      }
      if (maxed > 0) {
        parts.push(`${maxed} maxed`);
      } else if (owned > 0) {
        parts.push(`${owned} started`);
      }
      return parts.join(' · ');
    },
    onUnlock(nodeId: UpgradeNodeId): void {
      this.$emit('unlock', nodeId);
    },
  },
});
</script>

<style scoped>
.upgrade-tree-view {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.upgrade-tree-view__section {
  padding: 16px 18px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.upgrade-tree-view__section-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.upgrade-tree-view__section-title {
  margin: 0;
  color: #f4a460;
  font-size: 16px;
  font-weight: 700;
}

.upgrade-tree-view__section-summary {
  color: #7d7;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.upgrade-tree-view__section-desc {
  margin: 0 0 14px;
  color: #888;
  font-size: 13px;
}

.upgrade-tree-view__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
</style>
