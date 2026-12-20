<template>
  <div class="ascension-tree-shell">
    <div class="ascension-tree-toolbar">
      <div class="ascension-tree-toolbar__group">
        <button
          type="button"
          class="ascension-tree-toolbar__mode"
          :class="{'ascension-tree-toolbar__mode--active': viewMode === 'constellation'}"
          @click="viewMode = 'constellation'"
        >
          🌌 Constellation Tree
        </button>
        <button
          type="button"
          class="ascension-tree-toolbar__mode"
          :class="{'ascension-tree-toolbar__mode--active': viewMode === 'branches'}"
          @click="viewMode = 'branches'"
        >
          📋 Branches Grid
        </button>
      </div>

      <div class="ascension-tree-toolbar__filters">
        <button
          v-for="pill in filterPills"
          :key="pill.id"
          type="button"
          class="ascension-tree-toolbar__pill"
          :class="{'ascension-tree-toolbar__pill--active': activeFilter === pill.id}"
          @click="activeFilter = pill.id"
        >
          {{ pill.label }}
        </button>
      </div>

      <div v-if="viewMode === 'constellation'" class="ascension-tree-toolbar__zoom">
        <button type="button" class="ascension-tree-toolbar__zoom-btn" title="Zoom out" @click="adjustZoom(-0.12)">−</button>
        <span class="ascension-tree-toolbar__zoom-val">{{ Math.round(zoom * 100) }}%</span>
        <button type="button" class="ascension-tree-toolbar__zoom-btn" title="Zoom in" @click="adjustZoom(0.12)">+</button>
        <button type="button" class="ascension-tree-toolbar__zoom-btn" title="Fit entire tree" @click="fitToView">Fit</button>
        <button type="button" class="ascension-tree-toolbar__zoom-btn" title="Reset to 100%" @click="resetZoom">100%</button>
      </div>
    </div>

    <!-- Interactive Constellation Tree View -->
    <div v-if="viewMode === 'constellation'" class="ascension-tree-view">
      <div
        ref="scrollContainer"
        class="ascension-tree-view__scroll"
        :class="{'ascension-tree-view__scroll--dragging': isDragging}"
        @mousedown="onScrollMouseDown"
        @wheel.ctrl.prevent="onWheelZoom"
      >
        <div
          class="ascension-tree-view__scaler"
          :style="{
            width: Math.ceil(bounds.width * zoom) + 'px',
            height: Math.ceil(bounds.height * zoom) + 'px',
          }"
        >
          <div
            class="ascension-tree-view__canvas"
            :style="{
              width: bounds.width + 'px',
              height: bounds.height + 'px',
              transform: 'scale(' + zoom + ')',
            }"
          >
            <svg
              class="ascension-tree-view__edges"
              :width="bounds.width"
              :height="bounds.height"
            >
              <defs>
                <filter id="ascension-edge-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <marker
                  id="ascension-edge-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
                </marker>
              </defs>
              <path
                v-for="edge in flowEdges"
                :key="edge.id"
                :d="edgePath(edge)"
                class="ascension-tree-view__edge"
                :class="{'ascension-tree-view__edge--active': edge.data.active}"
                :filter="edge.data.active ? 'url(#ascension-edge-glow)' : undefined"
                marker-end="url(#ascension-edge-arrow)"
              />
            </svg>
            <AscensionTreeNode
              v-for="node in flowNodes"
              :key="node.id"
              :node-data="node.data"
              :dimmed="!matchesFilter(node)"
              :style="nodeStyle(node)"
              @unlock="onUnlock"
            />
          </div>
        </div>
      </div>
      <div class="ascension-tree-view__hint">
        Drag to pan · Use Fit / + / − or Ctrl + Scroll to zoom · Switch to Branches Grid for compact browsing
      </div>
    </div>

    <!-- Categorized Branches Grid View -->
    <div v-else class="ascension-branches">
      <section
        v-for="group in branchGroups"
        :key="group.id"
        class="ascension-branches__section"
      >
        <div class="ascension-branches__head">
          <h4 class="ascension-branches__title">{{ group.icon }} {{ group.title }}</h4>
          <span class="ascension-branches__count">{{ group.nodes.length }} node{{ group.nodes.length === 1 ? '' : 's' }}</span>
        </div>
        <div class="ascension-branches__grid">
          <AscensionTreeNode
            v-for="node in group.nodes"
            :key="node.id"
            :node-data="node.data"
            :inline-mode="true"
            @unlock="onUnlock"
          />
        </div>
      </section>
      <p v-if="branchGroups.length === 0" class="ascension-branches__empty">
        No ascension nodes match the selected filter.
      </p>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import AscensionTreeNode from '@/client/components/roguelike/AscensionTreeNode.vue';
import {
  buildAscensionFlowGraph,
  getAscensionGraphBounds,
  getAscensionEdgePath,
  AscensionFlowEdge,
  AscensionFlowNode,
} from '@/client/utils/AscensionFlowGraph';
import {AscensionNodeId, AscensionNodeType} from '@/common/roguelike/AscensionTree';

type TreeFilterId = 'all' | 'ready' | 'buff' | 'difficulty' | 'blueprint' | 'expansion';
type NodeCategory = 'buff' | 'difficulty' | 'blueprint' | 'expansion';

export default defineComponent({
  name: 'AscensionTreeView',
  components: {AscensionTreeNode},
  props: {
    unlockedNodeIds: {
      type: Array as PropType<ReadonlyArray<AscensionNodeId>>,
      required: true,
    },
    availablePoints: {
      type: Number,
      required: true,
    },
  },
  emits: ['unlock'],
  data() {
    return {
      viewMode: 'constellation' as 'constellation' | 'branches',
      activeFilter: 'all' as TreeFilterId,
      zoom: 0.78,
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragScrollLeft: 0,
      dragScrollTop: 0,
    };
  },
  computed: {
    flowGraph(): ReturnType<typeof buildAscensionFlowGraph> {
      return buildAscensionFlowGraph(undefined, this.unlockedNodeIds, this.availablePoints);
    },
    flowNodes(): ReadonlyArray<AscensionFlowNode> {
      return this.flowGraph.nodes;
    },
    flowEdges(): ReadonlyArray<AscensionFlowEdge> {
      return this.flowGraph.edges;
    },
    nodePositions(): Map<string, {x: number; y: number}> {
      return new Map(this.flowNodes.map((node) => [node.id, node.position]));
    },
    bounds(): {width: number; height: number} {
      return getAscensionGraphBounds(this.flowNodes);
    },
    readyCount(): number {
      return this.flowNodes.filter((n) => n.data.state.canUnlock).length;
    },
    filterPills(): ReadonlyArray<{id: TreeFilterId; label: string}> {
      return [
        {id: 'all', label: 'All'},
        {id: 'ready', label: `🟢 Ready (${this.readyCount})`},
        {id: 'buff', label: '✦ Buffs'},
        {id: 'difficulty', label: '🔥 Challenges'},
        {id: 'blueprint', label: '🃏 Blueprints'},
        {id: 'expansion', label: '🪐 Expansions'},
      ];
    },
    branchGroups() {
      const defs: ReadonlyArray<{id: NodeCategory; icon: string; title: string}> = [
        {id: 'buff', icon: '✦', title: 'Permanent Buffs & Economy'},
        {id: 'difficulty', icon: '🔥', title: 'Difficulty Challenges (+XP Multiplier)'},
        {id: 'blueprint', icon: '🃏', title: 'Custom Blueprint Cards'},
        {id: 'expansion', icon: '🪐', title: 'Expansion Modules'},
      ];
      return defs
        .map((def) => ({
          ...def,
          nodes: this.flowNodes.filter((n) => this.categoryOf(n) === def.id && this.matchesFilter(n)),
        }))
        .filter((g) => g.nodes.length > 0);
    },
  },
  mounted() {
    window.addEventListener('mousemove', this.onScrollMouseMove);
    window.addEventListener('mouseup', this.onScrollMouseUp);
    this.$nextTick(() => this.fitToView());
  },
  beforeUnmount() {
    window.removeEventListener('mousemove', this.onScrollMouseMove);
    window.removeEventListener('mouseup', this.onScrollMouseUp);
  },
  methods: {
    categoryOf(node: AscensionFlowNode): NodeCategory {
      const tile = node.data.tile;
      if (tile.type === AscensionNodeType.DIFFICULTY) {
        return 'difficulty';
      }
      const first = tile.levels[0];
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
    matchesFilter(node: AscensionFlowNode): boolean {
      if (this.activeFilter === 'all') {
        return true;
      }
      if (this.activeFilter === 'ready') {
        return node.data.state.canUnlock;
      }
      return this.categoryOf(node) === this.activeFilter;
    },
    adjustZoom(delta: number): void {
      this.zoom = Math.max(0.32, Math.min(1.3, Math.round((this.zoom + delta) * 100) / 100));
    },
    resetZoom(): void {
      this.zoom = 1;
    },
    fitToView(): void {
      const container = this.$refs.scrollContainer as HTMLElement | undefined;
      if (!container || this.bounds.width <= 0 || this.bounds.height <= 0) {
        return;
      }
      const scaleX = (container.clientWidth - 20) / this.bounds.width;
      const scaleY = (container.clientHeight - 20) / this.bounds.height;
      this.zoom = Math.max(0.28, Math.min(1, Math.round(Math.min(scaleX, scaleY) * 100) / 100));
      container.scrollLeft = 0;
      container.scrollTop = 0;
    },
    onWheelZoom(event: WheelEvent): void {
      this.adjustZoom(event.deltaY < 0 ? 0.08 : -0.08);
    },
    onScrollMouseDown(event: MouseEvent): void {
      if (event.button !== 0) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, .ascension-node__action')) {
        return;
      }
      const container = this.$refs.scrollContainer as HTMLElement | undefined;
      if (!container) {
        return;
      }
      this.isDragging = true;
      this.dragStartX = event.pageX;
      this.dragStartY = event.pageY;
      this.dragScrollLeft = container.scrollLeft;
      this.dragScrollTop = container.scrollTop;
    },
    onScrollMouseMove(event: MouseEvent): void {
      if (!this.isDragging) {
        return;
      }
      const container = this.$refs.scrollContainer as HTMLElement | undefined;
      if (!container) {
        return;
      }
      event.preventDefault();
      container.scrollLeft = this.dragScrollLeft - (event.pageX - this.dragStartX);
      container.scrollTop = this.dragScrollTop - (event.pageY - this.dragStartY);
    },
    onScrollMouseUp(): void {
      this.isDragging = false;
    },
    nodeStyle(node: AscensionFlowNode): Record<string, string> {
      return {
        left: `${node.position.x}px`,
        top: `${node.position.y}px`,
      };
    },
    edgePath(edge: AscensionFlowEdge): string {
      const from = this.nodePositions.get(edge.source);
      const to = this.nodePositions.get(edge.target);
      if (!from || !to) {
        return '';
      }
      return getAscensionEdgePath(from, to, edge.data.backward);
    },
    onUnlock(nodeId: string): void {
      this.$emit('unlock', nodeId);
    },
  },
});
</script>

<style scoped>
.ascension-tree-shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ascension-tree-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(18, 24, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.ascension-tree-toolbar__group,
.ascension-tree-toolbar__filters,
.ascension-tree-toolbar__zoom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ascension-tree-toolbar__mode {
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(255, 255, 255, 0.04);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.ascension-tree-toolbar__mode--active {
  background: linear-gradient(90deg, rgba(99, 102, 241, 0.35), rgba(168, 85, 247, 0.35));
  border-color: #a78bfa;
  color: #fff;
}

.ascension-tree-toolbar__pill {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(255, 255, 255, 0.04);
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.ascension-tree-toolbar__pill--active {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #e0f2fe;
}

.ascension-tree-toolbar__zoom-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.ascension-tree-toolbar__zoom-btn:hover {
  border-color: #a78bfa;
  color: #fff;
}

.ascension-tree-toolbar__zoom-val {
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
  min-width: 38px;
  text-align: center;
}

.ascension-tree-view {
  width: 100%;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(139, 92, 246, 0.35);
  background:
    radial-gradient(circle at 20% 15%, rgba(99, 102, 241, 0.18), transparent 45%),
    radial-gradient(circle at 80% 75%, rgba(168, 85, 247, 0.16), transparent 50%),
    linear-gradient(180deg, rgba(10, 14, 28, 0.98), rgba(6, 9, 18, 0.99));
  box-shadow: inset 0 0 50px rgba(0, 0, 0, 0.65);
}

.ascension-tree-view__scroll {
  width: 100%;
  height: 600px;
  overflow: auto;
  cursor: grab;
}

.ascension-tree-view__scroll--dragging {
  cursor: grabbing;
  user-select: none;
}

.ascension-tree-view__scaler {
  position: relative;
  min-width: 100%;
  min-height: 100%;
}

.ascension-tree-view__canvas {
  position: relative;
  transform-origin: top left;
  background-image:
    radial-gradient(circle, rgba(148, 163, 184, 0.22) 1px, transparent 1px),
    radial-gradient(circle, rgba(167, 139, 250, 0.18) 1px, transparent 1px);
  background-size: 26px 26px, 78px 78px;
  background-position: 0 0, 13px 13px;
}

.ascension-tree-view__edges {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
  z-index: 1;
}

.ascension-tree-view__edge {
  fill: none;
  stroke: rgba(148, 163, 184, 0.65);
  stroke-width: 2.4;
  stroke-dasharray: 6 4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ascension-tree-view__edge--active {
  stroke: #a78bfa;
  stroke-width: 3;
  stroke-dasharray: none;
}

.ascension-tree-view__hint {
  padding: 6px 12px;
  font-size: 11px;
  color: #94a3b8;
  background: rgba(0, 0, 0, 0.35);
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  text-align: right;
}

.ascension-branches {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ascension-branches__section {
  padding: 16px;
  border-radius: 12px;
  background: rgba(18, 24, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.ascension-branches__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ascension-branches__title {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: #e2e8f0;
}

.ascension-branches__count {
  font-size: 12px;
  color: #94a3b8;
}

.ascension-branches__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.ascension-branches__empty {
  color: #94a3b8;
  padding: 20px 0;
  text-align: center;
}
</style>
