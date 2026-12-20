<template>
  <div class="mech-tut-backdrop" role="dialog" aria-modal="true" :aria-label="tutorial.title">
    <div class="mech-tut-card">
      <div class="mech-tut-badge">{{ tutorial.badge }}</div>

      <div class="mech-tut-header">
        <div class="mech-tut-icon">{{ tutorial.icon }}</div>
        <div class="mech-tut-titles">
          <h2 class="mech-tut-title">{{ tutorial.title }}</h2>
          <p class="mech-tut-subtitle">{{ tutorial.subtitle }}</p>
        </div>
      </div>

      <ul class="mech-tut-bullets">
        <li v-for="(bullet, idx) in tutorial.bullets" :key="idx">
          <span class="mech-tut-dot">✦</span>
          <span>{{ bullet }}</span>
        </li>
      </ul>

      <div class="mech-tut-tip">
        <span class="mech-tut-tip-label">PRO TIP</span>
        <span>{{ tutorial.tip }}</span>
      </div>

      <div class="mech-tut-actions">
        <button
          type="button"
          class="mech-tut-skip-btn"
          @click="dismissAll"
        >
          Skip all tips for this profile
        </button>
        <button
          type="button"
          class="mech-tut-ok-btn"
          @click="dismissOne"
        >
          Got it!
        </button>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {
  MechanicTutorialDef,
  MechanicTutorialId,
  getMechanicTutorial,
} from '@/common/roguelike/MechanicTutorials';
import {paths} from '@/common/app/paths';
import {roguelikeFetch} from '@/client/utils/firebaseAuth';

export default defineComponent({
  name: 'MechanicTutorialModal',
  props: {
    tutorialId: {
      type: String as PropType<MechanicTutorialId>,
      required: true,
    },
    profileId: {
      type: String,
      required: true,
    },
  },
  emits: ['dismissed', 'dismissed-all'],
  computed: {
    tutorial(): MechanicTutorialDef {
      return getMechanicTutorial(this.tutorialId);
    },
  },
  methods: {
    dismissOne(): void {
      const id = this.tutorialId;
      this.$emit('dismissed', id);
      void roguelikeFetch(`/${paths.API_ROGUELIKE_TUTORIAL_SEEN}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({profileId: this.profileId, tutorialId: id}),
      }).catch((e) => console.error('Failed to persist tutorial dismissal:', e));
    },
    dismissAll(): void {
      this.$emit('dismissed-all');
      void roguelikeFetch(`/${paths.API_ROGUELIKE_TUTORIAL_SEEN}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({profileId: this.profileId, dismissAll: true}),
      }).catch((e) => console.error('Failed to persist skip-all tutorials:', e));
    },
  },
});
</script>

<style scoped>
.mech-tut-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10050;
  background: rgba(5, 8, 18, 0.78);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.mech-tut-card {
  width: 100%;
  max-width: 520px;
  border-radius: 16px;
  padding: 22px 24px 20px;
  background: linear-gradient(160deg, #131c36 0%, #0b1022 100%);
  border: 1.5px solid rgba(56, 189, 248, 0.55);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.75), 0 0 32px rgba(56, 189, 248, 0.18);
  color: #e2e8f0;
  font-family: inherit;
}

.mech-tut-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
  margin-bottom: 12px;
}

.mech-tut-header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 14px;
}

.mech-tut-icon {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  background: linear-gradient(145deg, rgba(56, 189, 248, 0.22), rgba(168, 85, 247, 0.22));
  border: 1px solid rgba(192, 132, 252, 0.4);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.mech-tut-titles {
  flex: 1;
}

.mech-tut-title {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.2;
}

.mech-tut-subtitle {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
  line-height: 1.4;
}

.mech-tut-bullets {
  list-style: none;
  margin: 0 0 14px;
  padding: 12px 14px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.mech-tut-bullets li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  line-height: 1.45;
  color: #e2e8f0;
}

.mech-tut-dot {
  color: #38bdf8;
  font-size: 11px;
  margin-top: 2px;
  flex-shrink: 0;
}

.mech-tut-tip {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  background: rgba(251, 191, 36, 0.1);
  border: 1px solid rgba(251, 191, 36, 0.32);
  font-size: 12px;
  color: #fef3c7;
  line-height: 1.4;
  margin-bottom: 18px;
}

.mech-tut-tip-label {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #fbbf24;
  flex-shrink: 0;
}

.mech-tut-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.mech-tut-skip-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
  padding: 6px 4px;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.mech-tut-skip-btn:hover {
  color: #cbd5e1;
}

.mech-tut-ok-btn {
  padding: 9px 24px;
  border-radius: 8px;
  border: 1px solid #7dd3fc;
  background: linear-gradient(90deg, #0284c7, #38bdf8);
  color: #082f49;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(56, 189, 248, 0.35);
  transition: transform 0.1s ease, filter 0.12s ease;
}

.mech-tut-ok-btn:hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}
</style>
