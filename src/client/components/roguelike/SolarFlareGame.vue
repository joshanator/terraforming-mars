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
          A runaway coronal storm is accelerating across Mars! Pilot your momentum-driven Solar Skimmer
          as storm speed climbs toward impossible velocity. Skim past flares for <strong>🔥 Graze Combos (up to ×3.0)</strong>,
          trigger <strong>🚀 Phase Boost (Space)</strong> to dash safely through plasma, and thread periodic
          <strong>⚡ Coronal Wave Walls (+250)</strong>!
          <span v-if="event.rewardMultiplier > 1" class="flare-mult">
            Salvage ×{{ event.rewardMultiplier.toFixed(2) }}
          </span>
        </p>

        <div class="flare-powerup-legend">
          <span>🛡️ <strong>Shield</strong> (+1 Shield)</span>
          <span>🧲 <strong>Magnet</strong> (Pulls Loot)</span>
          <span>⏱️ <strong>Chrono</strong> (Slows Flares)</span>
          <span>🔥 <strong>2× Score</strong> (Double Pts)</span>
        </div>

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
          Controls: <strong>← / →</strong> or <strong>A / D</strong> (momentum drift) · <strong>Space / Shift</strong> for invulnerable Phase Boost · Touch supported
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
          <span>SPEED: <strong class="flare-speed-val">{{ speedMultDisplay }}×</strong></span>
          <span>GRAZE: <strong class="flare-graze-val">×{{ grazeMultiplier.toFixed(1) }}</strong></span>
          <span>BOOST: <strong>{{ Math.floor(boostCharge) }}%</strong></span>
          <span>SHIELDS: <strong>{{ '🛡️'.repeat(Math.max(0, shields)) }}</strong></span>
          <span v-if="magnetTimer > 0" class="flare-buff-pill flare-buff-pill--magnet">🧲 {{ magnetTimer.toFixed(1) }}s</span>
          <span v-if="slowTimer > 0" class="flare-buff-pill flare-buff-pill--slow">⏱️ {{ slowTimer.toFixed(1) }}s</span>
          <span v-if="doubleTimer > 0" class="flare-buff-pill flare-buff-pill--double">🔥 2× {{ doubleTimer.toFixed(1) }}s</span>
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
            ◄ THRUST LEFT
          </button>
          <button
            type="button"
            class="flare-boost-btn"
            :disabled="boostCharge < 100"
            @pointerdown.prevent="triggerBoost">
            🚀 BOOST {{ boostCharge >= 100 ? 'READY' : Math.floor(boostCharge) + '%' }}
          </button>
          <button
            type="button"
            class="flare-pad-btn"
            @pointerdown.prevent="touchRight = true"
            @pointerup.prevent="touchRight = false"
            @pointerleave.prevent="touchRight = false"
            @pointercancel.prevent="touchRight = false">
            THRUST RIGHT ►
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

type FallingKind =
  | 'flare'
  | 'energy'
  | 'titanium'
  | 'relic'
  | 'pu_shield'
  | 'pu_magnet'
  | 'pu_slow'
  | 'pu_double';

interface FallingObj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: FallingKind;
  grazed?: boolean;
}

interface SolarWaveWall {
  y: number;
  vy: number;
  gapX: number;
  gapWidth: number;
  cleared: boolean;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

interface StarStreak {
  x: number;
  y: number;
  speed: number;
  len: number;
}

const CANVAS_W = 480;
const CANVAS_H = 340;
const MAX_SHIELDS = 4;
const SHIP_ACCEL = 1480;
const SHIP_COUNTER_ACCEL = 2500;
const SHIP_DRAG = 3.1;
const SHIP_MAX_VX = 410;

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
      scoreFrac: 0,
      shields: 3,
      elapsed: 0,
      speedMult: 1,
      grazeStreak: 0,
      boostCharge: 100,
      boostTimer: 0,
      waveTimer: 12,
      relicCaught: false,
      relicSpawned: false,
      endReason: '',
      submitting: false,
      submitError: '',
      shipX: CANVAS_W / 2,
      shipVx: 0,
      invulnTimer: 0,
      magnetTimer: 0,
      slowTimer: 0,
      doubleTimer: 0,
      spawnTimer: 0.35,
      powerUpTimer: 5.5,
      touchLeft: false,
      touchRight: false,
      keys: {} as Record<string, boolean>,
      objects: [] as FallingObj[],
      waves: [] as SolarWaveWall[],
      popups: [] as FloatingPopup[],
      stars: [] as StarStreak[],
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
    speedMultDisplay(): string {
      return this.speedMult.toFixed(1);
    },
    elapsedDisplay(): number {
      return Math.floor(this.elapsed);
    },
    grazeMultiplier(): number {
      return Math.min(3.0, 1 + Math.floor(this.grazeStreak / 2) * 0.25);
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
      } else if (['Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault();
        this.triggerBoost();
      }
    },
    onKeyUp(e: KeyboardEvent) {
      this.keys[e.code] = false;
    },
    triggerBoost() {
      if (this.phase !== 'playing' || this.boostCharge < 100) {
        return;
      }
      this.boostCharge = 0;
      this.boostTimer = 0.65;
      this.invulnTimer = Math.max(this.invulnTimer, 0.72);
      const dir = (this.keys.ArrowRight || this.keys.KeyD || this.touchRight ? 1 : 0) -
        (this.keys.ArrowLeft || this.keys.KeyA || this.touchLeft ? 1 : 0);
      if (dir !== 0) {
        this.shipVx = dir * SHIP_MAX_VX * 1.45;
      }
      this.score += 60;
      this.addPopup(this.shipX, CANVAS_H - 64, 'PHASE BOOST! +60', '#38bdf8');
    },
    addPopup(x: number, y: number, text: string, color: string) {
      this.popups.push({x, y, text, color, ttl: 0.9});
    },
    startGame() {
      this.score = 0;
      this.scoreFrac = 0;
      this.shields = 3;
      this.elapsed = 0;
      this.speedMult = 1;
      this.grazeStreak = 0;
      this.boostCharge = 100;
      this.boostTimer = 0;
      this.waveTimer = 12;
      this.relicCaught = false;
      this.relicSpawned = false;
      this.shipX = CANVAS_W / 2;
      this.shipVx = 0;
      this.invulnTimer = 0;
      this.magnetTimer = 0;
      this.slowTimer = 0;
      this.doubleTimer = 0;
      this.spawnTimer = 0.28;
      this.powerUpTimer = 5.0;
      this.objects = [];
      this.waves = [];
      this.popups = [];
      this.stars = Array.from({length: 34}, () => ({
        x: Math.random() * CANVAS_W,
        y: Math.random() * CANVAS_H,
        speed: 55 + Math.random() * 95,
        len: 4 + Math.random() * 10,
      }));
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
      // Endless speed curve: smoothly ramps from 1.0x -> 2.1x (~15s) -> 3.9x (~30s) -> impossible!
      this.speedMult = 1 + this.elapsed * 0.055 + this.elapsed * this.elapsed * 0.0014;

      const scoreMult = (this.doubleTimer > 0 ? 2 : 1) * this.grazeMultiplier;
      this.scoreFrac += dt * (24 + this.speedMult * 11) * scoreMult;
      if (this.scoreFrac >= 1) {
        const whole = Math.floor(this.scoreFrac);
        this.score += whole;
        this.scoreFrac -= whole;
      }

      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      this.boostCharge = Math.min(100, this.boostCharge + dt * 11);
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      this.slowTimer = Math.max(0, this.slowTimer - dt);
      this.doubleTimer = Math.max(0, this.doubleTimer - dt);

      // Momentum-based dynamic steering (inertia + snappy counter-thrust + orbital drag)
      const moveLeft = this.keys.ArrowLeft || this.keys.KeyA || this.touchLeft;
      const moveRight = this.keys.ArrowRight || this.keys.KeyD || this.touchRight;
      const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      if (dir !== 0) {
        const counterSteering = (dir > 0 && this.shipVx < 0) || (dir < 0 && this.shipVx > 0);
        const accel = counterSteering ? SHIP_COUNTER_ACCEL : SHIP_ACCEL;
        this.shipVx += dir * accel * dt;
      } else {
        this.shipVx *= Math.exp(-SHIP_DRAG * dt);
        if (Math.abs(this.shipVx) < 4) {
          this.shipVx = 0;
        }
      }

      const maxVx = SHIP_MAX_VX * Math.min(1.45, 1 + (this.speedMult - 1) * 0.08 + (this.boostTimer > 0 ? 0.35 : 0));
      this.shipVx = Math.max(-maxVx, Math.min(maxVx, this.shipVx));
      this.shipX += this.shipVx * dt;

      if (this.shipX < 22) {
        this.shipX = 22;
        this.shipVx = Math.abs(this.shipVx) * 0.35;
      } else if (this.shipX > CANVAS_W - 22) {
        this.shipX = CANVAS_W - 22;
        this.shipVx = -Math.abs(this.shipVx) * 0.35;
      }

      // Star streaks move faster with storm speed
      const visualSpeed = this.slowTimer > 0 ? this.speedMult * 0.55 : this.speedMult;
      for (const s of this.stars) {
        s.y += s.speed * visualSpeed * dt;
        if (s.y > CANVAS_H + 14) {
          s.y = -14;
          s.x = Math.random() * CANVAS_W;
        }
      }

      // Periodic Coronal Sweeper Wave Wall with a safe gap to thread (+250 pts)
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        const gapWidth = Math.max(76, 118 - this.speedMult * 12);
        const gapX = 36 + Math.random() * (CANVAS_W - 72 - gapWidth);
        this.waves.push({
          y: -16,
          vy: 112 * this.speedMult,
          gapX,
          gapWidth,
          cleared: false,
        });
        this.waveTimer = Math.max(8.5, 14 - this.speedMult * 1.1);
      }

      // Spawn Relic Pod around 13s if server rolled hasHiddenRelic
      if (this.event.hasHiddenRelic && !this.relicSpawned && this.elapsed >= 13) {
        this.relicSpawned = true;
        this.objects.push({
          x: 60 + Math.random() * (CANVAS_W - 120),
          y: -14,
          vx: (Math.random() - 0.5) * 45,
          vy: 125,
          r: 12,
          kind: 'relic',
        });
      }

      // Spawn Power-Ups periodically
      this.powerUpTimer -= dt;
      if (this.powerUpTimer <= 0) {
        const puPool: FallingKind[] = ['pu_shield', 'pu_magnet', 'pu_slow', 'pu_double'];
        const chosen = puPool[Math.floor(Math.random() * puPool.length)];
        this.objects.push({
          x: 34 + Math.random() * (CANVAS_W - 68),
          y: -16,
          vx: (Math.random() - 0.5) * 35,
          vy: Math.min(240, 115 + this.speedMult * 18),
          r: 12,
          kind: chosen,
        });
        this.powerUpTimer = Math.max(4.8, 8.2 - this.elapsed * 0.06) + Math.random() * 2.2;
      }

      // Spawn flares & collectibles at steadily escalating speed & density
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const roll = Math.random();
        let kind: FallingKind = 'flare';
        if (roll < 0.20) {
          kind = 'energy';
        } else if (roll < 0.31) {
          kind = 'titanium';
        }
        const baseVy = kind === 'flare' ? 148 : 128;
        this.objects.push({
          x: 20 + Math.random() * (CANVAS_W - 40),
          y: -14,
          vx: (Math.random() - 0.5) * (kind === 'flare' ? 60 + this.speedMult * 14 : 28),
          vy: baseVy * this.speedMult + Math.random() * 42,
          r: kind === 'flare' ? 11 : 9,
          kind,
        });

        // At high storm speed, occasionally fire an extra flanking flare
        if (kind === 'flare' && this.speedMult >= 2.2 && Math.random() < Math.min(0.6, (this.speedMult - 2) * 0.25)) {
          this.objects.push({
            x: 20 + Math.random() * (CANVAS_W - 40),
            y: -26,
            vx: (Math.random() - 0.5) * 85,
            vy: 155 * this.speedMult + Math.random() * 50,
            r: 10,
            kind: 'flare',
          });
        }

        this.spawnTimer = Math.max(0.055, 0.44 / Math.pow(this.speedMult, 0.85));
      }

      const shipY = CANVAS_H - 42;
      const flareSlow = this.slowTimer > 0 ? 0.5 : 1;

      // Update Coronal Sweeper Wave Walls
      const nextWaves: SolarWaveWall[] = [];
      for (const w of this.waves) {
        w.y += w.vy * flareSlow * dt;
        if (Math.abs(w.y - shipY) < 13) {
          const inGap = this.shipX >= w.gapX + 8 && this.shipX <= w.gapX + w.gapWidth - 8;
          if (!inGap && this.invulnTimer <= 0) {
            this.shields -= 1;
            this.grazeStreak = 0;
            this.invulnTimer = 0.85;
            this.addPopup(this.shipX, shipY - 22, 'CORONAL HIT!', '#f87171');
            if (this.shields <= 0) {
              this.finishGame(`Shields overwhelmed at ${this.speedMult.toFixed(1)}× storm speed (${Math.floor(this.elapsed)}s survived)!`);
              return;
            }
          }
        }
        if (!w.cleared && w.y > shipY + 14) {
          w.cleared = true;
          const pts = Math.round(250 * scoreMult);
          this.score += pts;
          this.boostCharge = Math.min(100, this.boostCharge + 25);
          this.addPopup(this.shipX, shipY - 26, `WAVE CLEARED! +${pts}`, '#fde047');
        }
        if (w.y < CANVAS_H + 24) {
          nextWaves.push(w);
        }
      }
      this.waves = nextWaves;

      const next: FallingObj[] = [];

      for (const obj of this.objects) {
        // Plasma Magnet pulls loot & Relic Pods toward the skimmer
        const isLoot = obj.kind === 'energy' || obj.kind === 'titanium' || obj.kind === 'relic';
        if (this.magnetTimer > 0 && isLoot) {
          const mdx = this.shipX - obj.x;
          const mdy = shipY - obj.y;
          const dist = Math.hypot(mdx, mdy);
          if (dist > 1 && dist < 175) {
            const pull = 520 * dt;
            obj.x += (mdx / dist) * pull;
            obj.y += (mdy / dist) * pull;
          }
        }

        const speedFactor = obj.kind === 'flare' ? flareSlow : 1;
        obj.x += obj.vx * speedFactor * dt;
        obj.y += obj.vy * speedFactor * dt;

        if (obj.x < 12 || obj.x > CANVAS_W - 12) {
          obj.vx *= -1;
          obj.x = Math.max(12, Math.min(CANVAS_W - 12, obj.x));
        }
        if (obj.y > CANVAS_H + 22) {
          continue;
        }

        const dx = obj.x - this.shipX;
        const dy = obj.y - shipY;
        const distSq = dx * dx + dy * dy;
        const hitDist = obj.r + 14;
        if (distSq <= hitDist * hitDist) {
          if (obj.kind === 'flare') {
            if (this.invulnTimer <= 0) {
              this.shields -= 1;
              this.grazeStreak = 0;
              this.invulnTimer = 0.85;
              this.addPopup(this.shipX, shipY - 22, 'SHIELD HIT!', '#f87171');
              if (this.shields <= 0) {
                this.finishGame(`Shields overwhelmed at ${this.speedMult.toFixed(1)}× storm speed (${Math.floor(this.elapsed)}s survived)!`);
                return;
              }
            }
          } else if (obj.kind === 'energy') {
            const pts = Math.round(100 * scoreMult);
            this.score += pts;
            this.addPopup(obj.x, obj.y, `+${pts}`, '#fde047');
          } else if (obj.kind === 'titanium') {
            const pts = Math.round(150 * scoreMult);
            this.score += pts;
            this.addPopup(obj.x, obj.y, `+${pts}`, '#38bdf8');
          } else if (obj.kind === 'relic') {
            const pts = Math.round(350 * scoreMult);
            this.score += pts;
            this.relicCaught = true;
            this.addPopup(obj.x, obj.y, 'RELIC POD!', '#f0abfc');
          } else if (obj.kind === 'pu_shield') {
            if (this.shields < MAX_SHIELDS) {
              this.shields += 1;
              this.addPopup(obj.x, obj.y, '+1 SHIELD!', '#4ade80');
            } else {
              const pts = Math.round(200 * scoreMult);
              this.score += pts;
              this.addPopup(obj.x, obj.y, `MAX SHIELD +${pts}`, '#4ade80');
            }
          } else if (obj.kind === 'pu_magnet') {
            this.magnetTimer = 6.5;
            this.addPopup(obj.x, obj.y, 'MAGNET!', '#22d3ee');
          } else if (obj.kind === 'pu_slow') {
            this.slowTimer = 5.5;
            this.addPopup(obj.x, obj.y, 'CHRONO SLOW!', '#c084fc');
          } else if (obj.kind === 'pu_double') {
            this.doubleTimer = 7.0;
            this.addPopup(obj.x, obj.y, '2× SCORE!', '#fbbf24');
          }
          continue;
        }

        // Graze / Near-Miss check for Solar Flares (builds Graze multiplier + Boost charge!)
        const grazeDist = obj.r + 36;
        if (obj.kind === 'flare' && !obj.grazed && distSq <= grazeDist * grazeDist) {
          obj.grazed = true;
          this.grazeStreak += 1;
          this.boostCharge = Math.min(100, this.boostCharge + 14);
          const pts = Math.round(45 * this.grazeMultiplier);
          this.score += pts;
          this.addPopup(this.shipX, shipY - 24, `GRAZE! +${pts}`, '#fb923c');
        }

        next.push(obj);
      }
      this.objects = next;

      // Update floating popups
      const nextPopups: FloatingPopup[] = [];
      for (const p of this.popups) {
        p.y -= 36 * dt;
        p.ttl -= dt;
        if (p.ttl > 0) {
          nextPopups.push(p);
        }
      }
      this.popups = nextPopups;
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

      // Warm solar corona gradient (tints violet during Chrono Slow)
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      if (this.slowTimer > 0) {
        grad.addColorStop(0, '#1e1138');
        grad.addColorStop(0.55, '#120d26');
        grad.addColorStop(1, '#080b18');
      } else {
        grad.addColorStop(0, '#2a0c06');
        grad.addColorStop(0.55, '#140914');
        grad.addColorStop(1, '#090b16');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Speed-line starfield
      ctx.strokeStyle = this.slowTimer > 0 ? 'rgba(192,132,252,0.35)' : 'rgba(255,220,180,0.24)';
      ctx.lineWidth = 1.2;
      for (const s of this.stars) {
        const stretch = Math.min(28, s.len * (0.7 + this.speedMult * 0.45));
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - stretch);
        ctx.stroke();
      }

      // Coronal Sweeper Wave Walls
      for (const w of this.waves) {
        ctx.fillStyle = 'rgba(255, 87, 34, 0.85)';
        ctx.fillRect(0, w.y - 5, w.gapX, 10);
        ctx.fillRect(w.gapX + w.gapWidth, w.y - 5, CANVAS_W - (w.gapX + w.gapWidth), 10);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(0, w.y - 2, w.gapX, 4);
        ctx.fillRect(w.gapX + w.gapWidth, w.y - 2, CANVAS_W - (w.gapX + w.gapWidth), 4);
        // Safe gap guide markers
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.gapX + 2, w.y - 6, w.gapWidth - 4, 12);
      }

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
        } else if (obj.kind === 'relic') {
          ctx.fillStyle = '#e879f9';
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          // Power-up orb
          const palette: Record<string, {fill: string; ring: string; glyph: string}> = {
            pu_shield: {fill: '#15803d', ring: '#4ade80', glyph: 'S'},
            pu_magnet: {fill: '#0e7490', ring: '#22d3ee', glyph: 'M'},
            pu_slow: {fill: '#6d28d9', ring: '#c084fc', glyph: 'T'},
            pu_double: {fill: '#b45309', ring: '#fbbf24', glyph: '2x'},
          };
          const style = palette[obj.kind] ?? palette.pu_shield;
          ctx.fillStyle = style.fill;
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = style.ring;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(style.glyph, obj.x, obj.y + 0.5);
        }
      }

      // Player Solar Skimmer with momentum banking tilt & active buff rings
      const shipY = CANVAS_H - 42;
      if (this.magnetTimer > 0) {
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(this.shipX, shipY, 34 + Math.sin(this.elapsed * 8) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (this.boostTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.shipX, shipY, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (this.invulnTimer <= 0 || this.boostTimer > 0 || Math.floor(this.elapsed * 16) % 2 === 0) {
        ctx.save();
        ctx.translate(this.shipX, shipY);
        ctx.rotate(this.shipVx * 0.00095);

        ctx.fillStyle = this.boostTimer > 0 ? '#e0f2fe' : this.doubleTimer > 0 ? '#fde047' : '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(16, 11);
        ctx.lineTo(0, 5);
        ctx.lineTo(-16, 11);
        ctx.closePath();
        ctx.fill();

        // Dynamic thruster flame
        const flameLen = 7 + Math.min(18, Math.abs(this.shipVx) * 0.025 + this.speedMult * 1.4 + (this.boostTimer > 0 ? 10 : 0));
        ctx.fillStyle = this.boostTimer > 0 ? '#38bdf8' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-4, 7);
        ctx.lineTo(4, 7);
        ctx.lineTo(0, 7 + flameLen);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Floating score & power-up popups
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      for (const p of this.popups) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.ttl / 0.9));
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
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

.flare-powerup-legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(251, 146, 60, 0.28);
  font-size: 11.5px;
  color: #fde68a;
}

.flare-speed-val {
  color: #fb923c;
}

.flare-buff-pill {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
}

.flare-buff-pill--magnet {
  background: rgba(34, 211, 238, 0.22);
  color: #a5f3fc;
  border: 1px solid rgba(34, 211, 238, 0.55);
}

.flare-buff-pill--slow {
  background: rgba(168, 85, 247, 0.24);
  color: #e9d5ff;
  border: 1px solid rgba(192, 132, 252, 0.55);
}

.flare-buff-pill--double {
  background: rgba(245, 158, 11, 0.24);
  color: #fde68a;
  border: 1px solid rgba(251, 191, 36, 0.55);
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
.flare-graze-val {
  color: #fb923c;
}

.flare-boost-btn {
  padding: 10px 12px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  background: linear-gradient(180deg, #38bdf8 0%, #0284c7 100%);
  color: #06131f;
  border: 1px solid #bae6fd;
  border-radius: 6px;
  cursor: pointer;
}

.flare-boost-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
