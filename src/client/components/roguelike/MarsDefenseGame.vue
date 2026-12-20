<template>
  <div class="mars-defense-backdrop" role="dialog" aria-modal="true" aria-label="Mars Defense Random Event">
    <div class="mars-defense-modal">
      <div class="mars-defense-header">
        <div class="mars-defense-title-group">
          <span class="mars-defense-badge">RANDOM EVENT · GEN {{ event.generation }}</span>
          <h2 class="mars-defense-title">MARS DEFENSE: ORBITAL INVADERS</h2>
        </div>
        <div class="mars-defense-header-actions">
          <button type="button" class="mars-defense-chip-btn" @click="muted = !muted">
            {{ muted ? 'SFX: OFF' : 'SFX: ON' }}
          </button>
          <span v-if="event.triggeredByDebug" class="mars-defense-debug-pill">DEBUG</span>
        </div>
      </div>

      <!-- Briefing screen -->
      <div v-if="phase === 'briefing'" class="mars-defense-briefing">
        <p class="mars-defense-intro">
          Hostile orbital raiders (including <strong>Armored Heavy Cruisers</strong> on Wave 2+) are descending!
          Survive <strong>45 seconds</strong>, chain hits for up to <strong>×4 Combo</strong>,
          charge your <strong>⚡ Orbital Railgun Beam (X / Shift)</strong>, dodge with <strong>🚀 Thruster Dash (E / Z)</strong>,
          and catch glowing <strong>Power-Up Capsules</strong>!
          <span v-if="event.rewardMultiplier > 1" class="mars-defense-mult-tag">
            Salvage ×{{ event.rewardMultiplier.toFixed(2) }}
          </span>
        </p>

        <div class="mars-defense-relic-hint">
          🎁 <strong>Bonus Relic Cache:</strong> Score <strong>1,500+</strong> for a chance to unlock an Orbital Relic Draft
          (boosted by your <strong>🍀 {{ luck }} Luck</strong>!).
        </div>

        <div class="mars-defense-tiers">
          <div
            v-for="t in displayTiers"
            :key="t.tier"
            class="mars-defense-tier-row">
            <span class="mars-defense-tier-score">{{ t.minScore }}+ pts</span>
            <span class="mars-defense-tier-name">{{ t.label }}</span>
            <span class="mars-defense-tier-reward">{{ t.rewardText }}</span>
          </div>
        </div>

        <p class="mars-defense-controls-hint">
          Controls: <strong>← / →</strong> or <strong>A / D</strong> move · <strong>Space</strong> fire · <strong>X / Shift</strong> Railgun Beam · <strong>E / Z</strong> Dash
        </p>

        <div class="mars-defense-actions">
          <button type="button" class="mars-defense-primary-btn" @click="startGame">
            LAUNCH DEFENSE
          </button>
          <button type="button" class="mars-defense-secondary-btn" :disabled="submitting" @click="skipEvent">
            Skip Event (No Salvage)
          </button>
        </div>
      </div>

      <!-- Active arcade canvas -->
      <div v-show="phase === 'playing'" class="mars-defense-stage">
        <div class="mars-defense-hud">
          <span>SCORE: <strong>{{ score }}</strong></span>
          <span>WAVE: <strong>{{ wave }}</strong></span>
          <span>COMBO: <strong>×{{ comboMultiplier }}</strong></span>
          <span>BEAM: <strong>{{ Math.floor(overdriveCharge) }}%</strong></span>
          <span>TIME: <strong>{{ timeLeft }}s</strong></span>
          <span>LIVES: <strong>{{ '♥'.repeat(Math.max(0, lives)) }}</strong></span>
          <span class="mars-defense-live-tier">
            {{ currentTierReward.tierLabel }} ({{ currentTierText }})
            <template v-if="activePowerupLabel"> · ⚡ {{ activePowerupLabel }}</template>
            <template v-if="relicDropPercent > 0"> · 🎁 Relic {{ relicDropPercent }}%</template>
          </span>
        </div>

        <canvas
          ref="canvas"
          :width="canvasWidth"
          :height="canvasHeight"
          class="mars-defense-canvas"
        ></canvas>

        <div class="mars-defense-touch-controls">
          <button
            type="button"
            class="mars-defense-pad-btn"
            @pointerdown.prevent="touchLeft = true"
            @pointerup.prevent="touchLeft = false"
            @pointerleave.prevent="touchLeft = false"
            @pointercancel.prevent="touchLeft = false">
            ◄ LEFT
          </button>
          <button
            type="button"
            class="mars-defense-fire-btn"
            @pointerdown.prevent="touchFire = true"
            @pointerup.prevent="touchFire = false"
            @pointerleave.prevent="touchFire = false"
            @pointercancel.prevent="touchFire = false">
            ● FIRE
          </button>
          <button
            type="button"
            class="mars-defense-beam-btn"
            :disabled="overdriveCharge < 100"
            @pointerdown.prevent="triggerOverdriveBeam">
            ⚡ BEAM {{ overdriveCharge >= 100 ? 'READY' : Math.floor(overdriveCharge) + '%' }}
          </button>
          <button
            type="button"
            class="mars-defense-dash-btn"
            :disabled="dashCooldown > 0"
            @pointerdown.prevent="triggerDash">
            🚀 {{ dashCooldown > 0 ? dashCooldown.toFixed(1) + 's' : 'DASH' }}
          </button>
          <button
            type="button"
            class="mars-defense-pad-btn"
            @pointerdown.prevent="touchRight = true"
            @pointerup.prevent="touchRight = false"
            @pointerleave.prevent="touchRight = false"
            @pointercancel.prevent="touchRight = false">
            RIGHT ►
          </button>
        </div>
      </div>

      <!-- Debrief / claim screen -->
      <div v-if="phase === 'debrief'" class="mars-defense-debrief">
        <div class="mars-defense-debrief-rank">{{ currentTierReward.tierLabel }}</div>
        <div class="mars-defense-debrief-score">FINAL SCORE: {{ score }}</div>
        <div class="mars-defense-debrief-reason">{{ endReason }} · Max Combo ×{{ maxComboReached }}</div>

        <div class="mars-defense-reward-box">
          <div class="mars-defense-reward-label">SALVAGE EARNED FOR THIS RUN</div>
          <div class="mars-defense-reward-value">{{ currentTierText }}</div>
          <div v-if="relicDropPercent > 0" class="mars-defense-relic-roll">
            🎁 Orbital Relic Cache Drop Chance: <strong>{{ relicDropPercent }}%</strong>
          </div>
        </div>

        <div v-if="submitError" class="mars-defense-error">{{ submitError }}</div>

        <div class="mars-defense-actions">
          <button
            type="button"
            class="mars-defense-primary-btn"
            :disabled="submitting"
            @click="claimReward">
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
  MARS_DEFENSE_TIERS,
  PendingRunEvent,
  RunEventReward,
  computeMarsDefenseRelicDropChance,
  computeMarsDefenseReward,
  formatRunEventReward,
} from '@/common/roguelike/RunEvents';
import {paths} from '@/common/app/paths';
import {PlayerViewModel} from '@/common/models/PlayerModel';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
}

interface Invader {
  x: number;
  y: number;
  row: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  points: number;
  color: string;
}

interface ShieldBlock {
  x: number;
  y: number;
  hp: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

type PowerupKind = 'rapid' | 'triple' | 'shield' | 'emp';

interface PowerupCapsule {
  x: number;
  y: number;
  vy: number;
  kind: PowerupKind;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Ufo {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  boss: boolean;
}

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
}

const CANVAS_W = 480;
const CANVAS_H = 340;
const ROUND_SECONDS = 45;
const PIXEL = 3;

const SPRITE_CRUISER_A = [
  '00111100',
  '01111110',
  '11011011',
  '11111111',
  '00100100',
  '01011010',
];
const SPRITE_CRUISER_B = [
  '00111100',
  '01111110',
  '11011011',
  '11111111',
  '01000010',
  '10011001',
];
const SPRITE_RAIDER_A = [
  '01000010',
  '00111100',
  '01100110',
  '11111111',
  '10111101',
  '00100100',
];
const SPRITE_RAIDER_B = [
  '01000010',
  '10111101',
  '11100111',
  '01111110',
  '00100100',
  '01000010',
];
const SPRITE_DRONE_A = [
  '00011000',
  '00111100',
  '01100110',
  '11111111',
  '01011010',
  '10000001',
];
const SPRITE_DRONE_B = [
  '00011000',
  '00111100',
  '01100110',
  '11111111',
  '00100100',
  '01000010',
];
const SPRITE_TURRET = [
  '000010000',
  '000111000',
  '001111100',
  '111111111',
  '111111111',
];
const SPRITE_UFO = [
  '0011111100',
  '0111111110',
  '1101101101',
  '0111111110',
  '0010000100',
];

const POWERUP_COLORS: Record<PowerupKind, string> = {
  rapid: '#ffe066',
  triple: '#59e0ff',
  shield: '#6ef29a',
  emp: '#f07dff',
};

const POWERUP_LETTERS: Record<PowerupKind, string> = {
  rapid: 'R',
  triple: 'T',
  shield: 'S',
  emp: 'E',
};

export default defineComponent({
  name: 'MarsDefenseGame',
  props: {
    event: {
      type: Object as PropType<PendingRunEvent>,
      required: true,
    },
    playerId: {
      type: String,
      required: true,
    },
    luck: {
      type: Number,
      default: 0,
    },
  },
  emits: ['resolved'],
  data() {
    return {
      canvasWidth: CANVAS_W,
      canvasHeight: CANVAS_H,
      phase: 'briefing' as 'briefing' | 'playing' | 'debrief',
      score: 0,
      wave: 1,
      lives: 3,
      timeLeft: ROUND_SECONDS,
      comboStreak: 0,
      maxComboReached: 1,
      rapidTimer: 0,
      tripleTimer: 0,
      overdriveCharge: 0,
      beamTimer: 0,
      dashCooldown: 0,
      dashInvulnTimer: 0,
      endReason: '',
      muted: false,
      submitting: false,
      submitError: '',
      touchLeft: false,
      touchRight: false,
      touchFire: false,
      rafId: 0,
      lastFrameTs: 0,
      elapsedSeconds: 0,
      playerX: CANVAS_W / 2 - 14,
      fireCooldown: 0,
      invaderDir: 1,
      invaderStepTimer: 0,
      invaderAnimFrame: 0,
      enemyFireTimer: 0.9,
      ufoTimer: 8,
      keys: {} as Record<string, boolean>,
      bullets: [] as Bullet[],
      invaders: [] as Invader[],
      shields: [] as ShieldBlock[],
      particles: [] as Particle[],
      powerups: [] as PowerupCapsule[],
      floatingTexts: [] as FloatingText[],
      stars: [] as Star[],
      ufo: {active: false, x: -40, y: 20, vx: 95, hp: 1, maxHp: 1, boss: false} as Ufo,
      audioCtx: null as AudioContext | null,
    };
  },
  computed: {
    comboMultiplier(): number {
      if (this.comboStreak >= 14) {
        return 4;
      }
      if (this.comboStreak >= 8) {
        return 3;
      }
      if (this.comboStreak >= 4) {
        return 2;
      }
      return 1;
    },
    activePowerupLabel(): string {
      const parts: string[] = [];
      if (this.beamTimer > 0) {
        parts.push(`RAILGUN ${this.beamTimer.toFixed(1)}s`);
      }
      if (this.tripleTimer > 0) {
        parts.push(`TRIPLE ${Math.ceil(this.tripleTimer)}s`);
      }
      if (this.rapidTimer > 0) {
        parts.push(`RAPID ${Math.ceil(this.rapidTimer)}s`);
      }
      return parts.join(' + ');
    },
    displayTiers(): Array<{tier: number; minScore: number; label: string; rewardText: string}> {
      return MARS_DEFENSE_TIERS
        .filter((t) => t.tier > 0)
        .map((t) => ({
          tier: t.tier,
          minScore: t.minScore,
          label: t.label,
          rewardText: formatRunEventReward(computeMarsDefenseReward(t.minScore, this.event.rewardMultiplier)),
        }));
    },
    currentTierReward(): RunEventReward {
      return computeMarsDefenseReward(this.score, this.event.rewardMultiplier);
    },
    currentTierText(): string {
      return formatRunEventReward(this.currentTierReward);
    },
    relicDropPercent(): number {
      return Math.round(computeMarsDefenseRelicDropChance(this.score, this.luck) * 100);
    },
  },
  mounted() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.initStars();
  },
  beforeUnmount() {
    this.stopLoop();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
    }
  },
  methods: {
    initStars() {
      const list: Star[] = [];
      for (let i = 0; i < 52; i++) {
        list.push({
          x: Math.floor(Math.random() * CANVAS_W),
          y: Math.floor(Math.random() * (CANVAS_H - 70)),
          size: i % 5 === 0 ? 2 : 1,
          alpha: 0.35 + (i % 6) * 0.1,
        });
      }
      this.stars = list;
    },
    playTone(freq: number, duration: number, type: 'square' | 'sine' | 'sawtooth' | 'triangle' = 'square', gainVal: number = 0.06) {
      if (this.muted) {
        return;
      }
      try {
        const AudioCtor = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!AudioCtor) {
          return;
        }
        if (!this.audioCtx) {
          this.audioCtx = new AudioCtor();
        }
        const ctx = this.audioCtx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(gainVal, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // Ignore audio restrictions
      }
    },
    onKeyDown(e: KeyboardEvent) {
      if (this.phase !== 'playing') {
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'KeyA', 'KeyD', 'KeyW'].includes(e.code)) {
        e.preventDefault();
        this.keys[e.code] = true;
      } else if (['KeyX', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault();
        this.triggerOverdriveBeam();
      } else if (['KeyE', 'KeyZ'].includes(e.code)) {
        e.preventDefault();
        this.triggerDash();
      }
    },
    onKeyUp(e: KeyboardEvent) {
      this.keys[e.code] = false;
    },
    triggerOverdriveBeam() {
      if (this.phase !== 'playing' || this.overdriveCharge < 100 || this.beamTimer > 0) {
        return;
      }
      this.overdriveCharge = 0;
      this.beamTimer = 1.8;
      this.playTone(1120, 0.28, 'sawtooth', 0.07);
      this.addFloatingText(this.playerX - 18, CANVAS_H - 68, '⚡ ORBITAL RAILGUN!', '#38bdf8');
    },
    triggerDash() {
      if (this.phase !== 'playing' || this.dashCooldown > 0) {
        return;
      }
      const moveLeft = this.keys.ArrowLeft || this.keys.KeyA || this.touchLeft;
      const moveRight = this.keys.ArrowRight || this.keys.KeyD || this.touchRight;
      const dir = moveLeft ? -1 : moveRight ? 1 : (this.playerX > CANVAS_W / 2 ? -1 : 1);
      this.playerX = Math.max(12, Math.min(CANVAS_W - 40, this.playerX + dir * 78));
      this.dashCooldown = 2.8;
      this.dashInvulnTimer = 0.45;
      this.playTone(620, 0.09, 'triangle', 0.05);
      this.spawnExplosion(this.playerX + 13, CANVAS_H - 42, '#7dd3fc');
      this.addFloatingText(this.playerX, CANVAS_H - 64, 'DASH!', '#7dd3fc');
    },
    addFloatingText(x: number, y: number, text: string, color: string) {
      this.floatingTexts.push({x, y, text, color, life: 0.85});
    },
    registerHit(basePoints: number, x: number, y: number, color: string, chargeAmount: number = 8) {
      this.comboStreak += 1;
      const mult = this.comboMultiplier;
      if (mult > this.maxComboReached) {
        this.maxComboReached = mult;
      }
      const gained = basePoints * mult;
      this.score += gained;
      if (this.beamTimer <= 0) {
        this.overdriveCharge = Math.min(100, this.overdriveCharge + chargeAmount);
      }
      this.addFloatingText(x, y, mult > 1 ? `+${gained} ×${mult}` : `+${gained}`, color);
    },
    maybeSpawnPowerup(x: number, y: number, guaranteed: boolean = false) {
      if (!guaranteed && Math.random() > 0.16) {
        return;
      }
      const kinds: PowerupKind[] = ['rapid', 'triple', 'shield', 'emp'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.powerups.push({x, y, vy: 85, kind});
    },
    applyPowerup(kind: PowerupKind) {
      this.playTone(980, 0.14, 'triangle', 0.07);
      if (kind === 'rapid') {
        this.rapidTimer = 8;
        this.addFloatingText(this.playerX, CANVAS_H - 64, 'RAPID FIRE!', '#ffe066');
      } else if (kind === 'triple') {
        this.tripleTimer = 8;
        this.addFloatingText(this.playerX, CANVAS_H - 64, 'TRIPLE SHOT!', '#59e0ff');
      } else if (kind === 'shield') {
        if (this.lives < 3) {
          this.lives += 1;
        }
        this.buildShields();
        this.addFloatingText(this.playerX, CANVAS_H - 64, 'SHIELDS REPAIRED!', '#6ef29a');
      } else if (kind === 'emp') {
        this.bullets = this.bullets.filter((b) => b.fromPlayer);
        const frontRow = this.invaders.filter((i) => i.alive).slice(-6);
        for (const inv of frontRow) {
          inv.alive = false;
          this.score += inv.points;
          this.spawnExplosion(inv.x + 12, inv.y + 9, '#f07dff');
        }
        this.addFloatingText(CANVAS_W / 2 - 40, CANVAS_H / 2, 'EMP NOVA!', '#f07dff');
      }
    },
    buildShields() {
      const blocks: ShieldBlock[] = [];
      const centers = [100, 240, 380];
      const blockSize = 6;
      for (const cx of centers) {
        for (let r = 0; r < 3; r++) {
          for (let c = -3; c <= 3; c++) {
            if (r === 2 && Math.abs(c) <= 1) {
              continue;
            }
            blocks.push({
              x: cx + c * blockSize,
              y: CANVAS_H - 86 + r * blockSize,
              hp: 2,
            });
          }
        }
      }
      this.shields = blocks;
    },
    spawnWave(waveNum: number) {
      const invaders: Invader[] = [];
      const cols = 8;
      const rows = 4;
      const startX = 48;
      const startY = 44 + Math.min(24, (waveNum - 1) * 6);
      const colGap = 44;
      const rowGap = 30;
      for (let r = 0; r < rows; r++) {
        const armored = waveNum >= 2 && r === 0;
        const points = armored ? 120 : r === 0 ? 80 : r === 1 ? 50 : 30;
        const color = armored ? '#e879f9' : r === 0 ? '#ff6ad5' : r === 1 ? '#ffae42' : '#7ef98a';
        const maxHp = armored ? 2 : 1;
        for (let c = 0; c < cols; c++) {
          invaders.push({
            x: startX + c * colGap,
            y: startY + r * rowGap,
            row: r,
            alive: true,
            hp: maxHp,
            maxHp,
            points,
            color,
          });
        }
      }
      this.invaders = invaders;
      this.invaderDir = 1;
      this.invaderStepTimer = 0;
    },
    startGame() {
      this.score = 0;
      this.wave = 1;
      this.lives = 3;
      this.comboStreak = 0;
      this.maxComboReached = 1;
      this.rapidTimer = 0;
      this.tripleTimer = 0;
      this.overdriveCharge = 25;
      this.beamTimer = 0;
      this.dashCooldown = 0;
      this.dashInvulnTimer = 0;
      this.timeLeft = ROUND_SECONDS;
      this.elapsedSeconds = 0;
      this.playerX = CANVAS_W / 2 - 14;
      this.bullets = [];
      this.particles = [];
      this.powerups = [];
      this.floatingTexts = [];
      this.keys = {};
      this.touchLeft = false;
      this.touchRight = false;
      this.touchFire = false;
      this.ufo = {active: false, x: -40, y: 20, vx: 95, hp: 1, maxHp: 1, boss: false};
      this.ufoTimer = 7;
      this.buildShields();
      this.spawnWave(1);
      this.phase = 'playing';
      this.lastFrameTs = performance.now();
      this.playTone(440, 0.12, 'square');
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
      this.playTone(this.score >= 1200 ? 660 : 220, 0.25, 'triangle');
    },
    spawnExplosion(x: number, y: number, color: string) {
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
        const speed = 35 + Math.random() * 85;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.32 + Math.random() * 0.2,
          color,
        });
      }
    },
    tick(now: number) {
      if (this.phase !== 'playing') {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
      this.lastFrameTs = now;

      this.update(dt);
      this.render();

      if (this.phase === 'playing') {
        this.rafId = requestAnimationFrame(this.tick);
      }
    },
    update(dt: number) {
      this.elapsedSeconds += dt;
      this.timeLeft = Math.max(0, Math.ceil(ROUND_SECONDS - this.elapsedSeconds));
      if (this.elapsedSeconds >= ROUND_SECONDS) {
        this.finishGame('45s orbital defense shift complete!');
        return;
      }

      this.rapidTimer = Math.max(0, this.rapidTimer - dt);
      this.tripleTimer = Math.max(0, this.tripleTimer - dt);
      this.beamTimer = Math.max(0, this.beamTimer - dt);
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.dashInvulnTimer = Math.max(0, this.dashInvulnTimer - dt);

      // Player movement
      const moveLeft = this.keys.ArrowLeft || this.keys.KeyA || this.touchLeft;
      const moveRight = this.keys.ArrowRight || this.keys.KeyD || this.touchRight;
      const firing = this.keys.Space || this.keys.ArrowUp || this.keys.KeyW || this.touchFire;
      const speed = 240;
      if (moveLeft) {
        this.playerX = Math.max(12, this.playerX - speed * dt);
      }
      if (moveRight) {
        this.playerX = Math.min(CANVAS_W - 40, this.playerX + speed * dt);
      }

      // Active Orbital Railgun Beam sweeps upward from player turret, piercing invaders & UFO
      if (this.beamTimer > 0) {
        const beamX = this.playerX + 13;
        if (this.ufo.active && beamX >= this.ufo.x - 10 && beamX <= this.ufo.x + 42) {
          this.ufo.hp = 0;
          this.ufo.active = false;
          const pts = this.ufo.boss ? 500 : 250;
          this.registerHit(pts, this.ufo.x, this.ufo.y + 10, '#ffd580', 0);
          this.spawnExplosion(this.ufo.x + 15, this.ufo.y + 8, '#38bdf8');
          this.maybeSpawnPowerup(this.ufo.x + 15, this.ufo.y + 12, true);
        }
        for (const inv of this.invaders) {
          if (inv.alive && beamX >= inv.x - 10 && beamX <= inv.x + 34) {
            inv.alive = false;
            this.registerHit(inv.points, inv.x, inv.y, '#38bdf8', 0);
            this.spawnExplosion(inv.x + 12, inv.y + 9, '#38bdf8');
            this.maybeSpawnPowerup(inv.x + 12, inv.y + 9, inv.maxHp > 1 && Math.random() < 0.35);
          }
        }
      }

      // Player fire (supports Rapid Fire & Triple Shot)
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      const activePlayerBullets = this.bullets.filter((b) => b.fromPlayer).length;
      const maxBullets = this.tripleTimer > 0 ? 6 : this.rapidTimer > 0 ? 4 : 2;
      const cooldown = this.rapidTimer > 0 ? 0.11 : 0.21;
      if (firing && this.fireCooldown <= 0 && activePlayerBullets < maxBullets) {
        if (this.tripleTimer > 0) {
          this.bullets.push(
            {x: this.playerX + 13, y: CANVAS_H - 50, vx: -65, vy: -340, fromPlayer: true},
            {x: this.playerX + 13, y: CANVAS_H - 50, vx: 0, vy: -350, fromPlayer: true},
            {x: this.playerX + 13, y: CANVAS_H - 50, vx: 65, vy: -340, fromPlayer: true},
          );
        } else {
          this.bullets.push({
            x: this.playerX + 13,
            y: CANVAS_H - 50,
            vx: 0,
            vy: -350,
            fromPlayer: true,
          });
        }
        this.fireCooldown = cooldown;
        this.playTone(this.tripleTimer > 0 ? 920 : 780, 0.05, 'square', 0.04);
      }

      // UFO / Dreadnought Boss spawning & motion
      this.ufoTimer -= dt;
      if (!this.ufo.active && this.ufoTimer <= 0) {
        const isBoss = this.wave >= 2;
        const fromLeft = Math.random() < 0.5;
        this.ufo = {
          active: true,
          x: fromLeft ? -36 : CANVAS_W + 4,
          y: 20,
          vx: (fromLeft ? 1 : -1) * (isBoss ? 80 : 108),
          hp: isBoss ? 3 : 1,
          maxHp: isBoss ? 3 : 1,
          boss: isBoss,
        };
        this.ufoTimer = 10 + Math.random() * 4;
        this.playTone(isBoss ? 320 : 520, 0.16, 'sine', 0.05);
      }
      if (this.ufo.active) {
        this.ufo.x += this.ufo.vx * dt;
        if (this.ufo.x < -52 || this.ufo.x > CANVAS_W + 52) {
          this.ufo.active = false;
        }
      }

      // Invader march
      const aliveInvaders = this.invaders.filter((inv) => inv.alive);
      if (aliveInvaders.length === 0) {
        this.score += 300;
        this.wave += 1;
        this.addFloatingText(CANVAS_W / 2 - 48, CANVAS_H / 2, `WAVE ${this.wave}! +300`, '#ffd580');
        this.playTone(880, 0.18, 'triangle', 0.06);
        this.spawnWave(this.wave);
        return;
      }

      const stepInterval = Math.max(0.11, 0.46 - this.wave * 0.05 - (32 - aliveInvaders.length) * 0.009);
      this.invaderStepTimer += dt;
      if (this.invaderStepTimer >= stepInterval) {
        this.invaderStepTimer = 0;
        this.invaderAnimFrame = 1 - this.invaderAnimFrame;
        let hitEdge = false;
        const dx = this.invaderDir * (10 + this.wave * 1.5);
        for (const inv of aliveInvaders) {
          if (inv.x + dx < 12 || inv.x + dx + 24 > CANVAS_W - 12) {
            hitEdge = true;
            break;
          }
        }
        if (hitEdge) {
          this.invaderDir *= -1;
          for (const inv of aliveInvaders) {
            inv.y += 14;
            if (inv.y + 18 >= CANVAS_H - 64) {
              this.finishGame('Invaders breached the Martian domes!');
              return;
            }
          }
        } else {
          for (const inv of aliveInvaders) {
            inv.x += dx;
          }
        }
      }

      // Enemy fire
      this.enemyFireTimer -= dt;
      if (this.enemyFireTimer <= 0 && aliveInvaders.length > 0) {
        const shooter = aliveInvaders[Math.floor(Math.random() * aliveInvaders.length)];
        this.bullets.push({
          x: shooter.x + 12,
          y: shooter.y + 18,
          vx: 0,
          vy: 155 + this.wave * 18,
          fromPlayer: false,
        });
        this.enemyFireTimer = Math.max(0.30, 0.92 - this.wave * 0.1);
      }

      // Update power-up capsules
      const nextPowerups: PowerupCapsule[] = [];
      for (const cap of this.powerups) {
        cap.y += cap.vy * dt;
        if (cap.y > CANVAS_H - 28) {
          continue;
        }
        if (cap.x >= this.playerX - 8 && cap.x <= this.playerX + 32 && cap.y >= CANVAS_H - 54 && cap.y <= CANVAS_H - 30) {
          this.applyPowerup(cap.kind);
          continue;
        }
        nextPowerups.push(cap);
      }
      this.powerups = nextPowerups;

      // Update bullets & collisions
      const remainingBullets: Bullet[] = [];
      for (const b of this.bullets) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < 0 || b.y > CANVAS_H - 26 || b.x < 0 || b.x > CANVAS_W) {
          continue;
        }

        let consumed = false;
        for (let i = this.shields.length - 1; i >= 0; i--) {
          const s = this.shields[i];
          if (b.x >= s.x && b.x <= s.x + 6 && b.y >= s.y && b.y <= s.y + 6) {
            s.hp -= 1;
            if (s.hp <= 0) {
              this.shields.splice(i, 1);
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          continue;
        }

        if (b.fromPlayer) {
          if (this.ufo.active && b.x >= this.ufo.x && b.x <= this.ufo.x + 34 && b.y >= this.ufo.y && b.y <= this.ufo.y + 18) {
            this.ufo.hp -= 1;
            if (this.ufo.hp <= 0) {
              this.ufo.active = false;
              const pts = this.ufo.boss ? 500 : 250;
              this.registerHit(pts, this.ufo.x, this.ufo.y + 10, '#ffd580', 22);
              this.spawnExplosion(this.ufo.x + 15, this.ufo.y + 8, '#ffd580');
              this.maybeSpawnPowerup(this.ufo.x + 15, this.ufo.y + 12, true);
              this.playTone(960, 0.16, 'sawtooth', 0.06);
            } else {
              this.spawnExplosion(b.x, b.y, '#ffae42');
              this.playTone(480, 0.06, 'square', 0.05);
            }
            continue;
          }

          let hitInvader = false;
          for (const inv of aliveInvaders) {
            if (b.x >= inv.x && b.x <= inv.x + 24 && b.y >= inv.y && b.y <= inv.y + 18) {
              inv.hp -= 1;
              if (inv.hp <= 0) {
                inv.alive = false;
                this.registerHit(inv.points, inv.x, inv.y, inv.color, inv.maxHp > 1 ? 12 : 8);
                this.spawnExplosion(inv.x + 12, inv.y + 9, inv.color);
                this.maybeSpawnPowerup(inv.x + 12, inv.y + 9, inv.maxHp > 1 && Math.random() < 0.35);
                this.playTone(300, 0.07, 'sawtooth', 0.05);
              } else {
                inv.color = '#fb7185';
                this.spawnExplosion(b.x, b.y, '#e879f9');
                this.addFloatingText(inv.x, inv.y, 'ARMOR CRACK!', '#f0abfc');
                this.playTone(540, 0.05, 'square', 0.04);
              }
              hitInvader = true;
              break;
            }
          }
          if (hitInvader) {
            continue;
          }
        } else {
          if (b.x >= this.playerX && b.x <= this.playerX + 27 && b.y >= CANVAS_H - 50 && b.y <= CANVAS_H - 32) {
            if (this.dashInvulnTimer > 0) {
              this.addFloatingText(this.playerX, CANVAS_H - 60, 'DODGED!', '#7dd3fc');
              continue;
            }
            this.lives -= 1;
            this.comboStreak = 0;
            this.spawnExplosion(this.playerX + 13, CANVAS_H - 42, '#ff5555');
            this.addFloatingText(this.playerX, CANVAS_H - 60, 'HIT!', '#ff6666');
            this.playTone(130, 0.22, 'sawtooth', 0.08);
            if (this.lives <= 0) {
              this.finishGame('Defense turret destroyed!');
              return;
            }
            continue;
          }
        }

        remainingBullets.push(b);
      }
      this.bullets = remainingBullets;

      // Particles
      const nextParticles: Particle[] = [];
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life > 0) {
          nextParticles.push(p);
        }
      }
      this.particles = nextParticles;

      // Floating texts
      const nextTexts: FloatingText[] = [];
      for (const ft of this.floatingTexts) {
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life > 0) {
          nextTexts.push(ft);
        }
      }
      this.floatingTexts = nextTexts;
    },
    drawSprite(ctx: CanvasRenderingContext2D, sprite: string[], x: number, y: number, color: string, scale: number = PIXEL) {
      ctx.fillStyle = color;
      for (let r = 0; r < sprite.length; r++) {
        const row = sprite[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '1') {
            ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), scale, scale);
          }
        }
      }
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

      ctx.fillStyle = '#090b16';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      for (const star of this.stars) {
        ctx.fillStyle = `rgba(255, 240, 220, ${star.alpha})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }

      // Mars horizon + domes
      ctx.fillStyle = '#5a2112';
      ctx.fillRect(0, CANVAS_H - 30, CANVAS_W, 30);
      ctx.fillStyle = '#8b351e';
      ctx.fillRect(0, CANVAS_H - 30, CANVAS_W, 4);
      const domeXs = [55, 175, 305, 425];
      for (const dx of domeXs) {
        ctx.fillStyle = '#3dc8ff';
        ctx.fillRect(dx - 8, CANVAS_H - 34, 16, 4);
        ctx.fillStyle = '#8ae8ff';
        ctx.fillRect(dx - 5, CANVAS_H - 37, 10, 3);
      }

      for (const s of this.shields) {
        ctx.fillStyle = s.hp >= 2 ? '#59d6ff' : '#2f7fa3';
        ctx.fillRect(s.x, s.y, 5, 5);
      }

      // Active Orbital Railgun Beam
      if (this.beamTimer > 0) {
        const beamX = Math.round(this.playerX + 13);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillRect(beamX - 11, 0, 22, CANVAS_H - 48);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(beamX - 4, 0, 8, CANVAS_H - 48);
      }

      // UFO / Boss
      if (this.ufo.active) {
        this.drawSprite(ctx, SPRITE_UFO, this.ufo.x, this.ufo.y, this.ufo.boss ? '#ff6a6a' : '#ffd580', 3);
        if (this.ufo.boss) {
          ctx.fillStyle = '#333';
          ctx.fillRect(Math.round(this.ufo.x), Math.round(this.ufo.y - 6), 30, 3);
          ctx.fillStyle = '#ff6a6a';
          ctx.fillRect(Math.round(this.ufo.x), Math.round(this.ufo.y - 6), Math.round((30 * this.ufo.hp) / this.ufo.maxHp), 3);
        }
      }

      // Invaders
      for (const inv of this.invaders) {
        if (!inv.alive) {
          continue;
        }
        let sprite: string[];
        if (inv.row === 0) {
          sprite = this.invaderAnimFrame === 0 ? SPRITE_CRUISER_A : SPRITE_CRUISER_B;
        } else if (inv.row === 1) {
          sprite = this.invaderAnimFrame === 0 ? SPRITE_RAIDER_A : SPRITE_RAIDER_B;
        } else {
          sprite = this.invaderAnimFrame === 0 ? SPRITE_DRONE_A : SPRITE_DRONE_B;
        }
        this.drawSprite(ctx, sprite, inv.x, inv.y, inv.color, PIXEL);
        if (inv.maxHp > 1 && inv.hp > 1) {
          ctx.fillStyle = '#f0abfc';
          ctx.fillRect(Math.round(inv.x + 2), Math.round(inv.y - 4), 20, 2);
        }
      }

      // Power-up capsules
      for (const cap of this.powerups) {
        const col = POWERUP_COLORS[cap.kind];
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(cap.x - 6), Math.round(cap.y - 6), 13, 13);
        ctx.fillStyle = '#090b16';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(POWERUP_LETTERS[cap.kind], Math.round(cap.x - 3), Math.round(cap.y + 4));
      }

      // Player turret (glows cyan during Railgun/Triple/Dash, gold during Rapid Fire)
      const turretColor = this.beamTimer > 0 || this.dashInvulnTimer > 0
        ? '#e0f2fe'
        : this.tripleTimer > 0
          ? '#59e0ff'
          : this.rapidTimer > 0
            ? '#ffe066'
            : '#f4a460';
      this.drawSprite(ctx, SPRITE_TURRET, this.playerX, CANVAS_H - 48, turretColor, PIXEL);

      // Bullets
      for (const b of this.bullets) {
        ctx.fillStyle = b.fromPlayer ? (this.tripleTimer > 0 ? '#59e0ff' : '#7df9ff') : '#ff5f5f';
        ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 4), 3, 9);
      }

      // Particles
      for (const p of this.particles) {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
      }

      // Floating score popups
      ctx.font = 'bold 11px monospace';
      for (const ft of this.floatingTexts) {
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      }
    },
    async submitScore(finalScore: number) {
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
          }),
        });
        const data = await res.json() as {
          ok?: boolean;
          playerModel?: PlayerViewModel;
          relicDropped?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          this.submitError = data.error ?? 'Failed to claim salvage. Please retry.';
          this.submitting = false;
          return;
        }
        this.$emit('resolved', data.playerModel);
      } catch {
        this.submitError = 'Network error while claiming salvage. Please retry.';
        this.submitting = false;
      }
    },
    claimReward() {
      void this.submitScore(this.score);
    },
    skipEvent() {
      void this.submitScore(0);
    },
  },
});
</script>

<style scoped>
.mars-defense-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9500;
  background: rgba(5, 8, 18, 0.86);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.mars-defense-modal {
  width: 100%;
  max-width: 580px;
  background: linear-gradient(180deg, #15192a 0%, #0d101c 100%);
  border: 2px solid #f4a460;
  border-radius: 10px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.75);
  color: #f0f3ff;
  padding: 16px 18px;
  font-family: 'Courier New', Courier, monospace;
}

.mars-defense-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid rgba(244, 164, 96, 0.3);
  padding-bottom: 10px;
}

.mars-defense-title-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mars-defense-badge {
  font-size: 11px;
  letter-spacing: 0.1em;
  color: #f4a460;
  font-weight: 700;
}

.mars-defense-title {
  margin: 0;
  font-size: 18px;
  color: #ffe2b8;
  letter-spacing: 0.04em;
}

.mars-defense-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mars-defense-chip-btn {
  padding: 4px 8px;
  font-size: 11px;
  font-family: inherit;
  background: rgba(255, 255, 255, 0.08);
  color: #ddd;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 4px;
  cursor: pointer;
}

.mars-defense-debug-pill {
  padding: 3px 7px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(160, 80, 255, 0.25);
  border: 1px solid #b57bff;
  color: #e4ccff;
  border-radius: 4px;
}

.mars-defense-intro {
  font-size: 13px;
  line-height: 1.5;
  margin: 0 0 10px;
  color: #dbe3ff;
}

.mars-defense-relic-hint {
  font-size: 12px;
  line-height: 1.45;
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(192, 132, 252, 0.14);
  border: 1px solid rgba(192, 132, 252, 0.45);
  color: #f3e8ff;
}

.mars-defense-mult-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  background: rgba(89, 214, 255, 0.2);
  border: 1px solid #59d6ff;
  border-radius: 4px;
  color: #8ee8ff;
  font-weight: 700;
}

.mars-defense-tiers {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mars-defense-tier-row {
  display: grid;
  grid-template-columns: 76px 128px 1fr;
  gap: 8px;
  font-size: 12px;
  align-items: center;
}

.mars-defense-tier-score {
  color: #ffd580;
  font-weight: 700;
}

.mars-defense-tier-name {
  color: #9be7ff;
}

.mars-defense-tier-reward {
  color: #b8ffbe;
  text-align: right;
}

.mars-defense-controls-hint {
  font-size: 12px;
  color: #aeb8d8;
  margin: 0 0 14px;
  text-align: center;
}

.mars-defense-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.mars-defense-primary-btn {
  padding: 10px 18px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  background: linear-gradient(180deg, #f4a460 0%, #d46a2c 100%);
  color: #140c06;
  border: 1px solid #ffd580;
  border-radius: 6px;
  cursor: pointer;
}

.mars-defense-primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.mars-defense-secondary-btn {
  padding: 10px 14px;
  font-family: inherit;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: #ccd;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 6px;
  cursor: pointer;
}

.mars-defense-hud {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 8px;
  padding: 6px 8px;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 4px;
  border: 1px solid rgba(244, 164, 96, 0.25);
}

.mars-defense-live-tier {
  flex-basis: 100%;
  color: #b8ffbe;
  text-align: center;
  font-weight: 700;
}

.mars-defense-canvas {
  display: block;
  width: 100%;
  height: auto;
  border: 2px solid rgba(244, 164, 96, 0.6);
  border-radius: 4px;
  background: #090b16;
  image-rendering: pixelated;
}

.mars-defense-touch-controls {
  display: grid;
  grid-template-columns: 1fr 1.2fr 1fr;
  gap: 8px;
  margin-top: 10px;
}

.mars-defense-pad-btn,
.mars-defense-fire-btn {
  padding: 10px 8px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
}

.mars-defense-pad-btn {
  background: rgba(90, 140, 220, 0.22);
  color: #d8ecff;
  border: 1px solid rgba(120, 180, 255, 0.45);
}

.mars-defense-fire-btn {
  background: rgba(244, 110, 60, 0.35);
  color: #ffe2b8;
  border: 1px solid #f4a460;
}

.mars-defense-debrief {
  text-align: center;
  padding: 8px 4px;
}

.mars-defense-debrief-rank {
  font-size: 20px;
  font-weight: 700;
  color: #ffd580;
  margin-bottom: 4px;
}

.mars-defense-debrief-score {
  font-size: 24px;
  font-weight: 700;
  color: #7df9ff;
  margin-bottom: 6px;
}

.mars-defense-debrief-reason {
  font-size: 13px;
  color: #b8c4e0;
  margin-bottom: 14px;
}

.mars-defense-reward-box {
  background: rgba(80, 200, 120, 0.14);
  border: 1px solid #6bd68a;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
}

.mars-defense-reward-label {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #9be7b0;
  margin-bottom: 4px;
}

.mars-defense-reward-value {
  font-size: 16px;
  font-weight: 700;
  color: #d8ffdf;
}

.mars-defense-relic-roll {
  margin-top: 8px;
  font-size: 12px;
  color: #e9d5ff;
}

.mars-defense-error {
  color: #ff8a8a;
  font-size: 12px;
  margin-bottom: 10px;
}
.mars-defense-beam-btn {
  padding: 10px 10px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 800;
  background: linear-gradient(180deg, #38bdf8 0%, #0284c7 100%);
  color: #06131f;
  border: 1px solid #bae6fd;
  border-radius: 6px;
  cursor: pointer;
}

.mars-defense-dash-btn {
  padding: 10px 10px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 800;
  background: rgba(168, 85, 247, 0.32);
  color: #f3e8ff;
  border: 1px solid #c084fc;
  border-radius: 6px;
  cursor: pointer;
}

.mars-defense-beam-btn:disabled,
.mars-defense-dash-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
