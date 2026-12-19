<template>
  <div class="sweeper-backdrop" role="dialog" aria-modal="true" aria-label="Asteroid Sweeper Random Event">
    <div class="sweeper-modal">
      <div class="sweeper-header">
        <div>
          <div class="sweeper-badge">RANDOM EVENT · GEN {{ event.generation }}</div>
          <h2 class="sweeper-title">☄️ DEEP-SPACE ASTEROID SWEEPER</h2>
        </div>
        <div class="sweeper-header-right">
          <span v-if="event.triggeredByDebug" class="sweeper-debug-pill">DEBUG</span>
          <span v-if="event.hasHiddenRelic" class="sweeper-relic-signal" title="A buried Relic Cache is hidden in one of the safe sectors!">
            📡 RELIC SIGNAL!
          </span>
        </div>
      </div>

      <!-- Briefing -->
      <div v-if="phase === 'briefing'" class="sweeper-briefing">
        <p class="sweeper-intro">
          Scan the <strong>8×8 asteroid belt</strong> to harvest Steel &amp; Titanium while avoiding
          <strong>9 unstable antimatter mines</strong>. Your first scan is always safe — and you can
          <strong>Extract</strong> your salvage at any time!
          <span v-if="event.rewardMultiplier > 1" class="sweeper-mult">
            Salvage ×{{ event.rewardMultiplier.toFixed(2) }}
          </span>
        </p>

        <div v-if="event.hasHiddenRelic" class="sweeper-anomaly-banner">
          🎁 <strong>ANOMALY DETECTED:</strong> A rare <strong>Relic Cache</strong> is buried in one of the safe tiles! Uncover it to unlock an Orbital Relic Draft!
        </div>

        <div class="sweeper-tiers">
          <div v-for="t in displayTiers" :key="t.tier" class="sweeper-tier-row">
            <span class="sweeper-tier-score">{{ t.minScore }}+ pts</span>
            <span class="sweeper-tier-name">{{ t.label }}</span>
            <span class="sweeper-tier-reward">{{ t.rewardText }}</span>
          </div>
        </div>

        <div class="sweeper-actions">
          <button type="button" class="sweeper-primary-btn" @click="startBoard">
            DEPLOY SCANNER
          </button>
          <button type="button" class="sweeper-secondary-btn" :disabled="submitting" @click="skipEvent">
            Skip Event
          </button>
        </div>
      </div>

      <!-- Active Minesweeper Grid -->
      <div v-else-if="phase === 'playing'" class="sweeper-play">
        <div class="sweeper-hud">
          <span>SCORE: <strong>{{ score }}</strong></span>
          <span>SAFE: <strong>{{ revealedSafe }}/{{ totalSafe }}</strong></span>
          <span>MINES: <strong>{{ mineCount - flaggedCount }}</strong></span>
          <span v-if="relicFound" class="sweeper-relic-found-pill">🎁 RELIC FOUND!</span>
          <span class="sweeper-live-tier">{{ currentTierReward.tierLabel }} ({{ currentTierText }})</span>
        </div>

        <div class="sweeper-toolbar">
          <button
            type="button"
            class="sweeper-mode-btn"
            :class="{'sweeper-mode-btn--active': flagMode}"
            @click="flagMode = !flagMode"
          >
            {{ flagMode ? '🚩 Flag Mode: ON' : '🔍 Scan Mode (Right-click to flag)' }}
          </button>
          <button
            type="button"
            class="sweeper-extract-btn"
            :disabled="revealedSafe === 0"
            @click="extractNow"
          >
            🚀 Extract Salvage ({{ score }} pts)
          </button>
        </div>

        <div class="sweeper-grid">
          <button
            v-for="(cell, idx) in cells"
            :key="idx"
            type="button"
            class="sweeper-cell"
            :class="cellClass(cell)"
            @click="onCellClick(idx)"
            @contextmenu.prevent="toggleFlag(idx)"
          >
            <template v-if="cell.revealed">
              <span v-if="cell.isMine">💥</span>
              <span v-else-if="cell.isRelic">🎁</span>
              <span v-else-if="cell.adjacent > 0" :class="'sweeper-num-' + cell.adjacent">{{ cell.adjacent }}</span>
            </template>
            <template v-else-if="cell.flagged">🚩</template>
          </button>
        </div>
      </div>

      <!-- Debrief -->
      <div v-else class="sweeper-debrief">
        <div class="sweeper-debrief-rank">{{ currentTierReward.tierLabel }}</div>
        <div class="sweeper-debrief-score">FINAL SCORE: {{ score }}</div>
        <div class="sweeper-debrief-reason">{{ endReason }}</div>

        <div class="sweeper-reward-box">
          <div class="sweeper-reward-label">ASTEROID SALVAGE EARNED</div>
          <div class="sweeper-reward-value">{{ currentTierText }}</div>
          <div v-if="relicFound" class="sweeper-relic-bonus">
            🎁 <strong>BURIED RELIC CACHE SECURED!</strong> You will choose a Relic next!
          </div>
        </div>

        <div v-if="submitError" class="sweeper-error">{{ submitError }}</div>

        <div class="sweeper-actions">
          <button type="button" class="sweeper-primary-btn" :disabled="submitting" @click="claimReward">
            {{ submitting ? 'CLAIMING SALVAGE...' : 'CLAIM SALVAGE & RETURN TO MARS' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {
  ASTEROID_SWEEPER_TIERS,
  PendingRunEvent,
  RunEventReward,
  RunEventType,
  computeRunEventReward,
  formatRunEventReward,
} from '@/common/roguelike/RunEvents';
import {paths} from '@/common/app/paths';

interface SweeperCell {
  isMine: boolean;
  isRelic: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

const GRID_SIZE = 8;
const MINE_COUNT = 9;

export default defineComponent({
  name: 'AsteroidSweeperGame',
  props: {
    event: {
      type: Object as PropType<PendingRunEvent>,
      required: true,
    },
    playerId: {
      type: String,
      required: true,
    },
  },
  emits: ['resolved'],
  data() {
    return {
      phase: 'briefing' as 'briefing' | 'playing' | 'debrief',
      cells: [] as SweeperCell[],
      boardSeeded: false,
      flagMode: false,
      score: 0,
      relicFound: false,
      endReason: '',
      submitting: false,
      submitError: '',
      mineCount: MINE_COUNT,
    };
  },
  computed: {
    totalSafe(): number {
      return GRID_SIZE * GRID_SIZE - MINE_COUNT;
    },
    revealedSafe(): number {
      return this.cells.filter((c) => c.revealed && !c.isMine).length;
    },
    flaggedCount(): number {
      return this.cells.filter((c) => c.flagged && !c.revealed).length;
    },
    displayTiers(): Array<{tier: number; minScore: number; label: string; rewardText: string}> {
      return ASTEROID_SWEEPER_TIERS
        .filter((t) => t.tier > 0)
        .map((t) => ({
          tier: t.tier,
          minScore: t.minScore,
          label: t.label,
          rewardText: formatRunEventReward(
            computeRunEventReward(RunEventType.ASTEROID_SWEEPER, t.minScore, this.event.rewardMultiplier),
          ),
        }));
    },
    currentTierReward(): RunEventReward {
      return computeRunEventReward(RunEventType.ASTEROID_SWEEPER, this.score, this.event.rewardMultiplier);
    },
    currentTierText(): string {
      return formatRunEventReward(this.currentTierReward);
    },
  },
  methods: {
    startBoard() {
      const list: SweeperCell[] = [];
      for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
        list.push({isMine: false, isRelic: false, revealed: false, flagged: false, adjacent: 0});
      }
      this.cells = list;
      this.boardSeeded = false;
      this.flagMode = false;
      this.score = 0;
      this.relicFound = false;
      this.phase = 'playing';
    },
    neighbors(idx: number): number[] {
      const r = Math.floor(idx / GRID_SIZE);
      const c = idx % GRID_SIZE;
      const out: number[] = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) {
            continue;
          }
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            out.push(nr * GRID_SIZE + nc);
          }
        }
      }
      return out;
    },
    seedBoardAvoiding(safeIdx: number) {
      const forbidden = new Set<number>([safeIdx, ...this.neighbors(safeIdx)]);
      const candidates: number[] = [];
      for (let i = 0; i < this.cells.length; i++) {
        if (!forbidden.has(i)) {
          candidates.push(i);
        }
      }
      // Shuffle candidates
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = candidates[i];
        candidates[i] = candidates[j];
        candidates[j] = tmp;
      }
      for (let m = 0; m < Math.min(MINE_COUNT, candidates.length); m++) {
        this.cells[candidates[m]].isMine = true;
      }

      // Compute adjacency counts
      for (let i = 0; i < this.cells.length; i++) {
        if (this.cells[i].isMine) {
          continue;
        }
        let count = 0;
        for (const n of this.neighbors(i)) {
          if (this.cells[n].isMine) {
            count++;
          }
        }
        this.cells[i].adjacent = count;
      }

      // Bury hidden Relic Cache on one non-mine, non-first-click cell
      if (this.event.hasHiddenRelic) {
        const relicPool = this.cells
          .map((c, i) => ({c, i}))
          .filter((x) => !x.c.isMine && x.i !== safeIdx);
        if (relicPool.length > 0) {
          const pick = relicPool[Math.floor(Math.random() * relicPool.length)];
          this.cells[pick.i].isRelic = true;
        }
      }

      this.boardSeeded = true;
    },
    toggleFlag(idx: number) {
      if (this.phase !== 'playing') {
        return;
      }
      const cell = this.cells[idx];
      if (!cell || cell.revealed) {
        return;
      }
      cell.flagged = !cell.flagged;
    },
    onCellClick(idx: number) {
      if (this.phase !== 'playing') {
        return;
      }
      const cell = this.cells[idx];
      if (!cell || cell.revealed) {
        return;
      }
      if (this.flagMode) {
        this.toggleFlag(idx);
        return;
      }
      if (cell.flagged) {
        return;
      }
      if (!this.boardSeeded) {
        this.seedBoardAvoiding(idx);
      }

      if (cell.isMine) {
        cell.revealed = true;
        for (const c of this.cells) {
          if (c.isMine || c.isRelic) {
            c.revealed = true;
          }
        }
        // Keep 60% of already-scanned salvage points
        this.score = Math.floor(this.score * 0.6);
        this.endReason = 'Antimatter mine detonated! Emergency extraction kept 60% of scanned salvage.';
        this.phase = 'debrief';
        return;
      }

      this.revealFlood(idx);

      if (this.revealedSafe >= this.totalSafe) {
        this.score += 500;
        this.endReason = 'Entire asteroid sector cleared safely! (+500 Clear Bonus)';
        this.phase = 'debrief';
      }
    },
    revealFlood(startIdx: number) {
      const queue: number[] = [startIdx];
      while (queue.length > 0) {
        const idx = queue.shift();
        if (idx === undefined) {
          continue;
        }
        const cell = this.cells[idx];
        if (!cell || cell.revealed || cell.isMine) {
          continue;
        }
        cell.revealed = true;
        cell.flagged = false;
        this.score += 35;
        if (cell.isRelic && !this.relicFound) {
          this.relicFound = true;
          this.score += 300;
        }
        if (cell.adjacent === 0) {
          for (const n of this.neighbors(idx)) {
            if (!this.cells[n].revealed && !this.cells[n].isMine) {
              queue.push(n);
            }
          }
        }
      }
    },
    extractNow() {
      this.endReason = `Extracted safely after scanning ${this.revealedSafe}/${this.totalSafe} sectors!`;
      this.phase = 'debrief';
    },
    cellClass(cell: SweeperCell): string {
      if (!cell.revealed) {
        return cell.flagged ? 'sweeper-cell--flagged' : 'sweeper-cell--hidden';
      }
      if (cell.isMine) {
        return 'sweeper-cell--mine';
      }
      if (cell.isRelic) {
        return 'sweeper-cell--relic';
      }
      return 'sweeper-cell--revealed';
    },
    async submitResult(finalScore: number, foundRelic: boolean) {
      if (this.submitting) {
        return;
      }
      this.submitting = true;
      this.submitError = '';
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_EVENT_RESULT}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            playerId: this.playerId,
            eventId: this.event.id,
            score: finalScore,
            relicFound: foundRelic,
          }),
        });
        const data = await res.json() as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          this.submitError = data.error ?? 'Failed to claim salvage. Please retry.';
          this.submitting = false;
          return;
        }
        this.$emit('resolved');
      } catch {
        this.submitError = 'Network error claiming salvage. Please retry.';
        this.submitting = false;
      }
    },
    claimReward() {
      void this.submitResult(this.score, this.relicFound);
    },
    skipEvent() {
      void this.submitResult(0, false);
    },
  },
});
</script>

<style scoped>
.sweeper-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9500;
  background: rgba(5, 8, 18, 0.88);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.sweeper-modal {
  width: 100%;
  max-width: 540px;
  background: linear-gradient(180deg, #161b2c 0%, #0d101b 100%);
  border: 2px solid #38bdf8;
  border-radius: 12px;
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.78);
  color: #f0f4ff;
  padding: 18px 20px;
  font-family: 'Courier New', Courier, monospace;
}

.sweeper-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.3);
  padding-bottom: 10px;
}

.sweeper-badge {
  font-size: 11px;
  color: #7dd3fc;
  letter-spacing: 0.1em;
  font-weight: 700;
}

.sweeper-title {
  margin: 4px 0 0;
  font-size: 18px;
  color: #e0f2fe;
}

.sweeper-header-right {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.sweeper-debug-pill {
  padding: 3px 7px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(160, 80, 255, 0.25);
  border: 1px solid #b57bff;
  color: #e4ccff;
  border-radius: 4px;
}

.sweeper-relic-signal {
  padding: 3px 8px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(251, 191, 36, 0.24);
  border: 1px solid #fbbf24;
  color: #fef08a;
  border-radius: 4px;
}

.sweeper-intro {
  font-size: 13px;
  line-height: 1.5;
  margin: 0 0 10px;
  color: #dbeafe;
}

.sweeper-mult {
  margin-left: 6px;
  padding: 1px 6px;
  background: rgba(56, 189, 248, 0.2);
  border: 1px solid #38bdf8;
  border-radius: 4px;
  color: #bae6fd;
  font-weight: 700;
}

.sweeper-anomaly-banner {
  margin-bottom: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(251, 191, 36, 0.14);
  border: 1px solid #fbbf24;
  color: #fef08a;
  font-size: 12px;
  line-height: 1.45;
}

.sweeper-tiers {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sweeper-tier-row {
  display: grid;
  grid-template-columns: 76px 132px 1fr;
  gap: 8px;
  font-size: 12px;
}

.sweeper-tier-score {
  color: #ffd580;
  font-weight: 700;
}

.sweeper-tier-name {
  color: #9be7ff;
}

.sweeper-tier-reward {
  color: #b8ffbe;
  text-align: right;
}

.sweeper-hud {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 8px;
  padding: 6px 8px;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 4px;
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.sweeper-relic-found-pill {
  color: #fde047;
  font-weight: 700;
}

.sweeper-live-tier {
  flex-basis: 100%;
  text-align: center;
  color: #b8ffbe;
  font-weight: 700;
}

.sweeper-toolbar {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.sweeper-mode-btn {
  padding: 6px 10px;
  font-family: inherit;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 5px;
  cursor: pointer;
}

.sweeper-mode-btn--active {
  background: rgba(251, 146, 60, 0.3);
  border-color: #fb923c;
  color: #ffedd5;
}

.sweeper-extract-btn {
  padding: 6px 12px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  background: rgba(74, 222, 128, 0.22);
  color: #bbf7d0;
  border: 1px solid #4ade80;
  border-radius: 5px;
  cursor: pointer;
}

.sweeper-extract-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.sweeper-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
  max-width: 420px;
  margin: 0 auto;
}

.sweeper-cell {
  aspect-ratio: 1 / 1;
  border-radius: 5px;
  font-family: inherit;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
}

.sweeper-cell--hidden {
  background: linear-gradient(180deg, #27324d 0%, #1c243a 100%);
  border: 1px solid #475a82;
  color: #e2e8f0;
}

.sweeper-cell--hidden:hover {
  border-color: #38bdf8;
  background: #2f3e60;
}

.sweeper-cell--flagged {
  background: rgba(251, 146, 60, 0.22);
  border: 1px solid #fb923c;
}

.sweeper-cell--revealed {
  background: #0d1220;
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: default;
}

.sweeper-cell--relic {
  background: radial-gradient(circle, rgba(251, 191, 36, 0.38) 0%, #1f1908 100%);
  border: 2px solid #fbbf24;
  cursor: default;
}

.sweeper-cell--mine {
  background: rgba(239, 68, 68, 0.38);
  border: 1px solid #ef4444;
  cursor: default;
}

.sweeper-num-1 {
  color: #60a5fa;
}

.sweeper-num-2 {
  color: #4ade80;
}

.sweeper-num-3 {
  color: #f87171;
}

.sweeper-num-4 {
  color: #c084fc;
}

.sweeper-num-5 {
  color: #fbbf24;
}

.sweeper-num-6 {
  color: #2dd4bf;
}

.sweeper-num-7 {
  color: #f472b6;
}

.sweeper-num-8 {
  color: #fff;
}

.sweeper-debrief {
  text-align: center;
  padding: 8px 4px;
}

.sweeper-debrief-rank {
  font-size: 20px;
  font-weight: 700;
  color: #ffd580;
  margin-bottom: 4px;
}

.sweeper-debrief-score {
  font-size: 24px;
  font-weight: 700;
  color: #7dd3fc;
  margin-bottom: 6px;
}

.sweeper-debrief-reason {
  font-size: 13px;
  color: #b8c4e0;
  margin-bottom: 14px;
}

.sweeper-reward-box {
  background: rgba(80, 200, 120, 0.14);
  border: 1px solid #6bd68a;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
}

.sweeper-reward-label {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #9be7b0;
  margin-bottom: 4px;
}

.sweeper-reward-value {
  font-size: 16px;
  font-weight: 700;
  color: #d8ffdf;
}

.sweeper-relic-bonus {
  margin-top: 8px;
  font-size: 12px;
  color: #fde047;
}

.sweeper-error {
  color: #ff8a8a;
  font-size: 12px;
  margin-bottom: 10px;
}

.sweeper-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.sweeper-primary-btn {
  padding: 10px 18px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  background: linear-gradient(180deg, #38bdf8 0%, #0284c7 100%);
  color: #06131f;
  border: 1px solid #bae6fd;
  border-radius: 6px;
  cursor: pointer;
}

.sweeper-primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sweeper-secondary-btn {
  padding: 10px 14px;
  font-family: inherit;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: #ccd;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 6px;
  cursor: pointer;
}
</style>
