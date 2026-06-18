<template>
  <div>
    <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px; margin-bottom: 24px;">
      <div>
        <h2 style="color: #f4a460; margin: 0 0 8px;">Cards Ready for Upgrade</h2>
        <p style="color: #aaa; margin: 0; max-width: 560px;">
          {{ cards.length }} card{{ cards.length === 1 ? '' : 's' }} have upgrade points to spend.
          Buy upgrades below or skip cards you want to handle later on the Cards tab.
        </p>
      </div>
      <button
        @click="$emit('skip-all')"
        style="padding: 10px 18px; background: transparent; border: 1px solid #666; color: #ddd; border-radius: 4px; cursor: pointer; font-weight: bold;">
        Skip All &amp; Continue to Profile
      </button>
    </div>

    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; align-items: start;">
      <RoguelikeCardUpgradeCard
        v-for="entry in cards"
        :key="entry.cardName"
        :card-name="entry.cardName"
        :progress="entry.progress"
        @buy="$emit('buy', entry.cardName, $event)"
        @skip="$emit('skip', entry.cardName)"
      />
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import RoguelikeCardUpgradeCard from '@/client/components/roguelike/RoguelikeCardUpgradeCard.vue';
import {CardProgressEntry} from '@/common/roguelike/CardUpgradeQueue';

export default defineComponent({
  name: 'RoguelikeCardUpgradeQueue',
  components: {RoguelikeCardUpgradeCard},
  props: {
    cards: {
      type: Array as PropType<ReadonlyArray<CardProgressEntry>>,
      required: true,
    },
  },
  emits: ['buy', 'skip', 'skip-all'],
});
</script>
