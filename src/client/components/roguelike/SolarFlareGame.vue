<template>
  <div class="flare-backdrop" role="dialog" aria-modal="true" aria-label="Solar Flare Runner Random Event">
    <div class="flare-modal">
      <div class="flare-header">
        <div>
          <div class="flare-badge">RANDOM EVENT · GEN {{ event.generation }}</div>
          <h2 class="flare-title">☀️ SOLAR FLARE RUNNER</h2>
        </div>
        <div class="flare-header-right">
          <span v-if="event.triggeredByDebug" class="flare-debug-pill">DEBUG</span>
          <span v-if="event.hasHiddenRelic" class="flare-relic-pill">🎁 RELIC POD IN ORBIT!</span>
        </div>
      </div>

      <!-- Briefing -->
      <div v-if="phase === 'briefing'" class="flare-briefing">
        <p class="flare-intro">
          A massive coronal mass ejection is sweeping Mars! Pilot your Solar Skimmer for
          <strong>30 seconds</strong>, dodge blazing <strong>Solar Fireballs</strong>, and scoop up
          <strong>⚡ Energy Cells (+100)</strong> &amp; <strong>💎 Titanium Shards (+150)</strong>.
          <span v-if="event.rewardMultiplier > 1" class="flare-mult">
            Salvage ×{{ event.rewardMultiplier.toFixed(2) }}
          </span>
        </p>

        <div v-if="event.hasHiddenRelic" class="flare-relic-banner">
          🎁 <strong>RELIC POD DETECTED:</strong> A glowing magenta <strong>Relic Pod</strong> will drift through the storm — catch it to unlock an Orbital Relic Draft!
        </div>

        <div class="flare-tiers">
          <div v-for="t in displayTiers" :key="t.tier" class="flare-tier-row">
            <span class="flare-tier-score">{{ t.minScore }}+ pts</span>
            <span class="flare-tier-name">{{ t.label }}</span>
            <span class="flare-tier-reward">{{ t.rewardText }}</span>
          </div>
        </div>

        <p class="flare-controls-hint">
          Controls: <strong>← / →</strong> or <strong>A / D</strong> to steer · Touch buttons supported
        </p>

        <div class="flare-actions">
          <button type="button" class="flare-primary-btn" @click="startGame">
            LAUNCH SKIMMER
          </button>
          <button type="button" class="flare-secondary-btn" :disabled="submitting" @click="skipEvent">
            Skip Event
          </button>
        </div>
      </div>

      <!-- Active Canvas -->
      <div v-show="phase === 'playing'" class="flare-stage">
        <div class="flare-hud">
          <span>SCORE: <strong>{{ score }}</strong></span>
          <span>TIME: <strong>{{ timeLeft }}s</strong></span>
          <span>SHIELDS: <strong>{{ '🛡️'.repeat(Math.max(0, shields)) }}</strong></span>
          <span v-if="relicCaught" class="flare-relic-caught">🎁 RELIC POD CAUGHT!</span>
          <span class="flare-live-tier">{{ currentTierReward.tierLabel }} ({{ currentTierText }})</span>
        </div>

        <canvas
          ref="canvas"
          :width="canvasWidth"
          :height="canvasHeight"
          class="flare-canvas"
        ></canvas>

        <div class="flare-touch-controls">
          <button
            type="button"
            class="flare-pad-btn"
            @pointerdown.prevent="touchLeft = true"
            @pointerup.prevent="touchLeft = false"
            @pointerleave.prevent="touchLeft = false"
            @pointercancel.prevent="touchLeft = false">
            ◄ STEER LEFT
          </button>
          <button
            type="button"
            class="flare-pad-btn"
            @pointerdown.prevent="touchRight = true"
            @pointerup.prevent="touchRight = false"
            @pointerleave.prevent="touchRight = false"
            @pointercancel.prevent="touchRight = false">
            STEER RIGHT ►
          </button>
        </div>
      </div>

      <!-- Debrief -->
      <div v-if="phase === 'debrief'" class="flare-debrief">
        <div class="flare-debrief-rank">{{ currentTierReward.tierLabel }}</div>
        <div class="flare-debrief-score">FINAL SCORE: {{ score }}</div>
        <div class="flare-debrief-reason">{{ endReason }}</div>

        <div class="flare-reward-box">
          <div class="flare-reward-label">SOLAR HARVEST EARNED</div>
          <div class="flare-reward-value">{{ currentTierText }}</div>
          <div v-if="relicCaught" class="flare-relic-caught">
            🎁 <strong>ORBITAL RELIC POD CAPTURED!</strong> Choose a Relic next!
          </div>
        </div>

        <div v-if="submitError" class="flare-error">{{ submitError }}</div>

        <div class="flare-actions">
          <button type="button" class="flare-primary-btn" :disabled="submitting" @click="claimReward">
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
  PendingRunEvent,
  RunEventReward,
  RunEventType,
  SOLAR_FLARE_TIERS,
  computeRunEventReward,
  formatRunEventReward,
} from '@/common/roguelike/RunEvents';
import {paths} from '@/common/app/paths';

type FallingKind = 'flare' | 'energy' | 'titanium' | 'relic';

interface FallingObj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: FallingKind;
}

const CANVAS_W = 480;
const CANVAS_H = 340;
const ROUND_SECONDS = 30;

export default defineComponent({
  name: 'SolarFlareGame',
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
      canvasWidth: CANVAS_W,
      canvasHeight: CANVAS_H,
      phase: 'briefing' as 'briefing' | 'playing' | 'debrief',
      score: 0,
      shields: 3,
      timeLeft: ROUND_SECONDS,
      elapsed: 0,
      relicCaught: false,
      relicSpawned: false,
      endReason: '',
      submitting: false,
      submitError: '',
      shipX: CANVAS_W / 2,
      invulnTimer: 0,
      spawnTimer: 0.35,
      touchLeft: false,
      touchRight: false,
      keys: {} as Record<string, boolean>,
      objects: [] as FallingObj[],
      rafId: 0,
      lastTs: 0,
    };
  },
  computed: {
    displayTiers(): Array<{tier: number; minScore: number; label: string; rewardText: string}> {
      return SOLAR_FLARE_TIERS
        .filter((t) => t.tier > 0)
        .map((t) => ({
          tier: t.tier,
          minScore: t.minScore,
          label: t.label,
          rewardText: formatRunEventReward(
            computeRunEventReward(RunEventType.SOLAR_FLARE, t.minScore, this.event.rewardMultiplier),
          ),
        }));
    },
    currentTierReward(): RunEventReward {
      return computeRunEventReward(RunEventType.SOLAR_FLARE, this.score, this.event.rewardMultiplier);
    },
    currentTierText(): string {
      return formatRunEventReward(this.currentTierReward);
    },
  },
  mounted() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  },
  beforeUnmount() {
    this.stopLoop();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  },
  methods: {
    onKeyDown(e: KeyboardEvent) {
      if (this.phase !== 'playing') {
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        this.keys[e.code] = true;
      }
    },
    onKeyUp(e: KeyboardEvent) {
      this.keys[e.code] = false;
    },
    startGame() {
      this.score = 0;
      this.shields = 3;
      this.timeLeft = ROUND_SECONDS;
      this.elapsed = 0;
      this.relicCaught = false;
      this.relicSpawned = false;
      this.shipX = CANVAS_W / 2;
      this.invulnTimer = 0;
      this.spawnTimer = 0.25;
      this.objects = [];
      this.keys = {};
      this.touchLeft = false;
      this.touchRight = false;
      this.phase = 'playing';
      this.lastTs = performance.now();
      this.$nextTick(() => {
        this.rafId = requestAnimationFrame(this.tick);
      });
    },
    stopLoop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    },
    finishGame(reason: string) {
      this.stopLoop();
      this.endReason = reason;
      this.phase = 'debrief';
    },
    tick(now: number) {
      if (this.phase !== 'playing') {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.render();
      if (this.phase === 'playing') {
        this.rafId = requestAnimationFrame(this.tick);
      }
    },
    update(dt: number) {
      this.elapsed += dt;
      this.timeLeft = Math.max(0, Math.ceil(ROUND_SECONDS - this.elapsed));
      if (this.elapsed >= ROUND_SECONDS) {
        this.score += 250;
        this.finishGame('Survived the 30s solar storm! (+250 Survival Bonus)');
        return;
      }

      // Passive distance score
      this.score += Math.floor(dt * 30);
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      const moveLeft = this.keys.ArrowLeft || this.keys.KeyA || this.touchLeft;
      const moveRight = this.keys.ArrowRight || this.keys.KeyD || this.touchRight;
      const speed = 285;
      if (moveLeft) {
        this.shipX = Math.max(22, this.shipX - speed * dt);
      }
      if (moveRight) {
        this.shipX = Math.min(CANVAS_W - 22, this.shipX + speed * dt);
      }

      // Spawn Relic Pod around halfway through if server rolled hasHiddenRelic
      if (this.event.hasHiddenRelic && !this.relicSpawned && this.elapsed >= 11) {
        this.relicSpawned = true;
        this.objects.push({
          x: 60 + Math.random() * (CANVAS_W - 120),
          y: -14,
          vx: (Math.random() - 0.5) * 40,
          vy: 120,
          r: 12,
          kind: 'relic',
        });
      }

      // Spawn flares & collectibles
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const difficulty = 1 + this.elapsed / 25;
        const roll = Math.random();
        let kind: FallingKind = 'flare';
        if (roll < 0.24) {
          kind = 'energy';
        } else if (roll < 0.36) {
          kind = 'titanium';
        }
        this.objects.push({
          x: 20 + Math.random() * (CANVAS_W - 40),
          y: -14,
          vx: (Math.random() - 0.5) * (kind === 'flare' ? 55 : 25),
          vy: (kind === 'flare' ? 145 : 130) * difficulty + Math.random() * 45,
          r: kind === 'flare' ? 11 : 9,
          kind,
        });
        this.spawnTimer = Math.max(0.16, 0.42 - this.elapsed * 0.008);
      }

      const shipY = CANVAS_H - 42;
      const next: FallingObj[] = [];
      for (const obj of this.objects) {
        obj.x += obj.vx * dt;
        obj.y += obj.vy * dt;
        if (obj.x < 12 || obj.x > CANVAS_W - 12) {
          obj.vx *= -1;
        }
        if (obj.y > CANVAS_H + 20) {
          continue;
        }

        const dx = obj.x - this.shipX;
        const dy = obj.y - shipY;
        const hitDist = obj.r + 14;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          if (obj.kind === 'flare') {
            if (this.invulnTimer <= 0) {
              this.shields -= 1;
              this.invulnTimer = 0.85;
              if (this.shields <= 0) {
                this.finishGame('Solar Skimmer shields overwhelmed!');
                return;
              }
            }
          } else if (obj.kind === 'energy') {
            this.score += 100;
          } else if (obj.kind === 'titanium') {
            this.score += 150;
          } else if (obj.kind === 'relic') {
            this.score += 350;
            this.relicCaught = true;
          }
          continue;
        }

        next.push(obj);
      }
      this.objects = next;
    },
    render() {
      const canvas = this.$refs.canvas as HTMLCanvasElement | undefined;
      if (!canvas) {
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      // Warm solar corona gradient
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      grad.addColorStop(0, '#2a0c06');
      grad.addColorStop(0.55, '#140914');
      grad.addColorStop(1, '#090b16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Falling objects
      for (const obj of this.objects) {
        if (obj.kind === 'flare') {
          ctx.fillStyle = '#ff5722';
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd54f';
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, obj.r * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (obj.kind === 'energy') {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(obj.x - 6, obj.y - 8, 12, 16);
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(obj.x - 2, obj.y - 5, 4, 10);
        } else if (obj.kind === 'titanium') {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(obj.x, obj.y - 10);
          ctx.lineTo(obj.x + 9, obj.y);
          ctx.lineTo(obj.x, obj.y + 10);
          ctx.lineTo(obj.x - 9, obj.y);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#e879f9';
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Player Solar Skimmer
      const shipY = CANVAS_H - 42;
      if (this.invulnTimer <= 0 || Math.floor(this.elapsed * 16) % 2 === 0) {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(this.shipX, shipY - 15);
        ctx.lineTo(this.shipX + 16, shipY + 11);
        ctx.lineTo(this.shipX, shipY + 5);
        ctx.lineTo(this.shipX - 16, shipY + 11);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(this.shipX - 4, shipY + 8, 8, 6);
      }
    },
    async submitResult(finalScore: number, caughtRelic: boolean) {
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
            relicFound: caughtRelic,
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
      void this.submitResult(this.score, this.relicCaught);
    },
    skipEvent() {
      void this.submitResult(0, false);
    },
  },
});
</script>

<style scoped>
.flare-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9500;
  background: rgba(12, 5, 5, 0.88);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.flare-modal {
  width: 100%;
  max-width: 560px;
  background: linear-gradient(180deg, #221318 0%, #100b14 100%);
  border: 2px solid #fb923c;
  border-radius: 12px;
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.8);
  color: #fff5eb;
  padding: 18px 20px;
  font-family: 'Courier New', Courier, monospace;
}

.flare-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid rgba(251, 146, 60, 0.35);
  padding-bottom: 10px;
}

.flare-badge {
  font-size: 11px;
  color: #fdba74;
  letter-spacing: 0.1em;
  font-weight: 700;
}

.flare-title {
  margin: 4px 0 0;
  font-size: 18px;
  color: #ffedd5;
}

.flare-header-right {
  display: flex;
  gap: 6px;
}

.flare-debug-pill {
  padding: 3px 7px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(160, 80, 255, 0.25);
  border: 1px solid #b57bff;
  color: #e4ccff;
  border-radius: 4px;
}

.flare-relic-pill {
  padding: 3px 8px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(232, 121, 249, 0.25);
  border: 1px solid #e879f9;
  color: #fae8ff;
  border-radius: 4px;
}

.flare-intro {
  font-size: 13px;
  line-height: 1.5;
  margin: 0 0 10px;
  color: #ffedd5;
}

.flare-mult {
  margin-left: 6px;
  padding: 1px 6px;
  background: rgba(251, 146, 60, 0.22);
  border: 1px solid #fb923c;
  border-radius: 4px;
  color: #fed7aa;
  font-weight: 700;
}

.flare-relic-banner {
  margin-bottom: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(232, 121, 249, 0.16);
  border: 1px solid #e879f9;
  color: #fae8ff;
  font-size: 12px;
}

.flare-tiers {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.flare-tier-row {
  display: grid;
  grid-template-columns: 76px 132px 1fr;
  gap: 8px;
  font-size: 12px;
}

.flare-tier-score {
  color: #ffd580;
  font-weight: 700;
}

.flare-tier-name {
  color: #fdba74;
}

.flare-tier-reward {
  color: #b8ffbe;
  text-align: right;
}

.flare-controls-hint {
  font-size: 12px;
  color: #d6c5b8;
  margin: 0 0 14px;
  text-align: center;
}

.flare-hud {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 8px;
  padding: 6px 8px;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 4px;
  border: 1px solid rgba(251, 146, 60, 0.3);
}

.flare-relic-caught {
  color: #f0abfc;
  font-weight: 700;
}

.flare-live-tier {
  flex-basis: 100%;
  text-align: center;
  color: #b8ffbe;
  font-weight: 700;
}

.flare-canvas {
  display: block;
  width: 100%;
  height: auto;
  border: 2px solid rgba(251, 146, 60, 0.65);
  border-radius: 6px;
  image-rendering: pixelated;
}

.flare-touch-controls {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}

.flare-pad-btn {
  padding: 10px 8px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  border-radius: 6px;
  background: rgba(251, 146, 60, 0.24);
  color: #ffedd5;
  border: 1px solid #fb923c;
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
}

.flare-debrief {
  text-align: center;
  padding: 8px 4px;
}

.flare-debrief-rank {
  font-size: 20px;
  font-weight: 700;
  color: #ffd580;
  margin-bottom: 4px;
}

.flare-debrief-score {
  font-size: 24px;
  font-weight: 700;
  color: #fdba74;
  margin-bottom: 6px;
}

.flare-debrief-reason {
  font-size: 13px;
  color: #d6c5b8;
  margin-bottom: 14px;
}

.flare-reward-box {
  background: rgba(80, 200, 120, 0.14);
  border: 1px solid #6bd68a;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
}

.flare-reward-label {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #9be7b0;
  margin-bottom: 4px;
}

.flare-reward-value {
  font-size: 16px;
  font-weight: 700;
  color: #d8ffdf;
}

.flare-error {
  color: #ff8a8a;
  font-size: 12px;
  margin-bottom: 10px;
}

.flare-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.flare-primary-btn {
  padding: 10px 18px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  background: linear-gradient(180deg, #fb923c 0%, #ea580c 100%);
  color: #1a0902;
  border: 1px solid #fed7aa;
  border-radius: 6px;
  cursor: pointer;
}

.flare-primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.flare-secondary-btn {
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
