<template>
  <div
    class="ascension-node"
    :class="nodeClass"
  >
    <div class="ascension-node__glow"></div>
    <div class="ascension-node__top">
      <div class="ascension-node__title-wrap">
        <span class="ascension-node__icon">{{ nodeIcon }}</span>
        <span class="ascension-node__name">{{ tile.name }}</span>
      </div>
      <span class="ascension-node__badge" :class="badgeClass">{{ categoryLabel }}</span>
    </div>

    <div v-if="state.maxLevel > 1" class="ascension-node__pips-row">
      <div class="ascension-node__pips">
        <span
          v-for="idx in state.maxLevel"
          :key="idx"
          class="ascension-node__pip"
          :class="{
            'ascension-node__pip--filled': idx <= state.level,
            'ascension-node__pip--next': idx === state.level + 1 && state.canUnlock,
          }"
        ></span>
      </div>
      <span class="ascension-node__level">{{ state.level }} / {{ state.maxLevel }}</span>
    </div>

    <div v-if="state.currentBonus" class="ascension-node__bonus">
      ✦ {{ state.currentBonus }}
    </div>
    <div v-if="state.nextDescription" class="ascension-node__next">
      {{ state.nextDescription }}
    </div>

    <div class="ascension-node__footer">
      <span v-if="state.nextCost !== undefined" class="ascension-node__cost">
        ◆ {{ state.nextCost }} AP
      </span>
      <span v-else class="ascension-node__cost ascension-node__cost--empty">MAX</span>
      <button
        v-if="state.canUnlock"
        type="button"
        class="ascension-node__action"
        :class="actionClass"
        @click.stop="unlock"
      >
        {{ state.level > 0 ? 'Upgrade' : 'Unlock' }}
      </button>
      <span v-else-if="state.isMaxed" class="ascension-node__status ascension-node__status--maxed">✓ Maxed</span>
      <span v-else class="ascension-node__status ascension-node__status--locked">{{ state.lockReason ?? 'Locked' }}</span>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {AscensionDisplayTile, AscensionTileNodeState} from '@/common/roguelike/AscensionTreeDisplay';
import {AscensionNodeType} from '@/common/roguelike/AscensionTree';

type AscensionNodeData = {
  tile: AscensionDisplayTile;
  state: AscensionTileNodeState;
};

type VisualCategory = 'difficulty' | 'blueprint' | 'expansion' | 'buff';

export default defineComponent({
  name: 'AscensionTreeNode',
  props: {
    nodeData: {
      type: Object as PropType<AscensionNodeData>,
      required: true,
    },
    dimmed: {
      type: Boolean,
      default: false,
    },
    inlineMode: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['unlock'],
  computed: {
    tile(): AscensionDisplayTile {
      return this.nodeData.tile;
    },
    state(): AscensionTileNodeState {
      return this.nodeData.state;
    },
    visualCategory(): VisualCategory {
      if (this.tile.type === AscensionNodeType.DIFFICULTY) {
        return 'difficulty';
      }
      const first = this.tile.levels[0];
      if (first?.effects.unlockedCustomCards && first.effects.unlockedCustomCards.length > 0) {
        return 'blueprint';
      }
      if (
        first?.effects.moonExpansionUnlocked ||
        first?.effects.venusExpansionUnlocked ||
        first?.effects.coloniesExpansionUnlocked ||
        first?.effects.turmoilExpansionUnlocked ||
        first?.effects.aresExpansionUnlocked ||
        first?.effects.pathfindersExpansionUnlocked
      ) {
        return 'expansion';
      }
      return 'buff';
    },
    nodeIcon(): string {
      switch (this.visualCategory) {
      case 'difficulty':
        return '🔥';
      case 'blueprint':
        return '🃏';
      case 'expansion':
        return '🪐';
      default:
        return '✦';
      }
    },
    categoryLabel(): string {
      switch (this.visualCategory) {
      case 'difficulty':
        return 'Challenge';
      case 'blueprint':
        return 'Blueprint';
      case 'expansion':
        return 'Expansion';
      default:
        return 'Buff';
      }
    },
    badgeClass(): string {
      return `ascension-node__badge--${this.visualCategory}`;
    },
    actionClass(): string {
      return `ascension-node__action--${this.visualCategory}`;
    },
    nodeClass(): Record<string, boolean> {
      return {
        'ascension-node--inline': this.inlineMode,
        'ascension-node--dimmed': this.dimmed,
        [`ascension-node--cat-${this.visualCategory}`]: true,
        'ascension-node--maxed': this.state.isMaxed,
        'ascension-node--available': this.state.canUnlock,
        'ascension-node--owned': this.state.level > 0 && !this.state.isMaxed,
        'ascension-node--locked': this.state.level === 0 && !this.state.canUnlock,
      };
    },
  },
  methods: {
    unlock(): void {
      if (!this.state.nextNodeId) {
        return;
      }
      this.$emit('unlock', this.state.nextNodeId);
    },
  },
});
</script>

<style scoped>
.ascension-node {
  position: absolute;
  width: 230px;
  min-height: 132px;
  box-sizing: border-box;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1.5px solid rgba(148, 163, 184, 0.28);
  background: linear-gradient(160deg, rgba(24, 32, 52, 0.96) 0%, rgba(12, 16, 28, 0.98) 100%);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.48);
  color: #e8edf5;
  font-size: 12.5px;
  line-height: 1.35;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease, opacity 0.16s ease;
}

.ascension-node--inline {
  position: relative;
  width: 100%;
  min-height: 138px;
}

.ascension-node:hover {
  transform: translateY(-2px);
  z-index: 4;
}

.ascension-node--dimmed {
  opacity: 0.24;
  filter: grayscale(0.5);
}

.ascension-node__glow {
  position: absolute;
  inset: 0;
  background: linear-gradient(130deg, rgba(255, 255, 255, 0.07) 0%, transparent 48%);
  pointer-events: none;
}

.ascension-node--available.ascension-node--cat-buff {
  border-color: #38bdf8;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35), 0 0 22px rgba(56, 189, 248, 0.25);
}

.ascension-node--available.ascension-node--cat-difficulty {
  border-color: #fb923c;
  box-shadow: 0 0 0 1px rgba(251, 146, 60, 0.35), 0 0 22px rgba(249, 115, 22, 0.25);
}

.ascension-node--available.ascension-node--cat-blueprint {
  border-color: #c084fc;
  box-shadow: 0 0 0 1px rgba(192, 132, 252, 0.38), 0 0 22px rgba(168, 85, 247, 0.28);
}

.ascension-node--available.ascension-node--cat-expansion {
  border-color: #818cf8;
  box-shadow: 0 0 0 1px rgba(129, 140, 248, 0.38), 0 0 22px rgba(99, 102, 241, 0.28);
}

.ascension-node--owned {
  border-color: rgba(74, 222, 128, 0.55);
}

.ascension-node--maxed {
  border-color: #4ade80;
  background: linear-gradient(160deg, rgba(18, 48, 34, 0.96) 0%, rgba(10, 26, 20, 0.98) 100%);
  box-shadow: 0 0 18px rgba(34, 197, 94, 0.22);
}

.ascension-node--locked {
  opacity: 0.72;
}

.ascension-node__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ascension-node__title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ascension-node__icon {
  font-size: 14px;
  flex-shrink: 0;
}

.ascension-node__name {
  font-weight: 800;
  font-size: 13.5px;
  color: #f8fafc;
  line-height: 1.2;
}

.ascension-node__badge {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  flex-shrink: 0;
}

.ascension-node__badge--difficulty {
  background: rgba(239, 68, 68, 0.22);
  color: #fca5a5;
  border: 1px solid rgba(248, 113, 113, 0.45);
}

.ascension-node__badge--buff {
  background: rgba(56, 189, 248, 0.18);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.42);
}

.ascension-node__badge--blueprint {
  background: rgba(168, 85, 247, 0.24);
  color: #e9d5ff;
  border: 1px solid rgba(192, 132, 252, 0.5);
}

.ascension-node__badge--expansion {
  background: rgba(99, 102, 241, 0.24);
  color: #c7d2fe;
  border: 1px solid rgba(129, 140, 248, 0.5);
}

.ascension-node__pips-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ascension-node__pips {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.ascension-node__pip {
  width: 10px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}

.ascension-node__pip--filled {
  background: #4ade80;
  box-shadow: 0 0 6px rgba(74, 222, 128, 0.65);
}

.ascension-node__pip--next {
  background: rgba(125, 211, 252, 0.55);
}

.ascension-node__level {
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.ascension-node__bonus {
  color: #86efac;
  font-size: 12px;
  font-weight: 600;
}

.ascension-node__next {
  color: #cbd5e1;
  font-size: 12px;
  margin-bottom: 4px;
}

.ascension-node__footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.ascension-node__cost {
  color: #c4b5fd;
  font-weight: 800;
  font-size: 12px;
}

.ascension-node__cost--empty {
  color: #4ade80;
}

.ascension-node__action {
  padding: 4px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  color: #0b1120;
  transition: filter 0.14s ease, transform 0.14s ease;
}

.ascension-node__action:hover {
  filter: brightness(1.12);
  transform: scale(1.03);
}

.ascension-node__action--buff {
  background: linear-gradient(90deg, #38bdf8, #818cf8);
}

.ascension-node__action--difficulty {
  background: linear-gradient(90deg, #fb923c, #f87171);
}

.ascension-node__action--blueprint {
  background: linear-gradient(90deg, #c084fc, #f59e0b);
}

.ascension-node__action--expansion {
  background: linear-gradient(90deg, #818cf8, #c084fc);
}

.ascension-node__status {
  color: #64748b;
  font-size: 11px;
  font-weight: 700;
}

.ascension-node__status--locked {
  color: #fca5a5;
  max-width: 130px;
  text-align: right;
  line-height: 1.2;
}

.ascension-node__status--maxed {
  color: #4ade80;
}
</style>
