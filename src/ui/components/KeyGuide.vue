<script setup lang="ts">
import { computed } from 'vue';
import { KEY_GUIDES, type KeyGuideId } from '../keyGuides';
import Icon from './Icon.vue';

/** A folded "how do I get this key?" row under a key field: steps, a link to the page and notes. */
const props = defineProps<{ id: KeyGuideId }>();
const guide = computed(() => KEY_GUIDES[props.id]);
const host = computed(() => new URL(guide.value.url).host.replace(/^www\./, '') + new URL(guide.value.url).pathname.replace(/\/$/, ''));
const parts = (step: string) => step.split('{link}');
</script>

<template>
  <details class="guide">
    <summary><Icon name="info" :size="16" />چطور کلید {{ guide.name }} بگیرم؟<Icon name="chevron" :size="14" class="chev" /></summary>
    <ol>
      <li v-for="(s, i) in guide.steps" :key="i">
        <template v-for="(p, j) in parts(s)" :key="j">
          <a v-if="j" :href="guide.url" target="_blank" rel="noreferrer" dir="ltr">{{ host }}</a>{{ p }}
        </template>
      </li>
    </ol>
    <p v-for="(n, i) in guide.notes" :key="i" class="note">{{ n }}</p>
    <div class="acts">
      <a class="btn sm" :href="guide.url" target="_blank" rel="noreferrer"><Icon name="external" :size="14" />باز کردن صفحه‌ی کلید {{ guide.name }}</a>
      <slot />
    </div>
  </details>
</template>

<style scoped>
.guide {
  padding: 4px 16px 4px 16px;
}
summary {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  color: var(--accent-strong);
  font-size: var(--fs-md);
  cursor: pointer;
  list-style: none;
}
summary::-webkit-details-marker {
  display: none;
}
summary :deep(svg:first-child) {
  color: var(--accent-strong);
}
.chev {
  transition: transform 0.2s ease;
}
.guide[open] .chev {
  transform: rotate(180deg);
}
ol {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0 10px;
  padding-inline-start: 22px;
  list-style: persian;
  font-size: var(--fs-md);
  line-height: var(--lh);
  color: var(--text-2);
}
ol li::marker {
  color: var(--text-3);
}
a:not(.btn) {
  color: var(--accent-strong);
  text-decoration: underline;
  text-underline-offset: 3px;
  unicode-bidi: isolate;
}
.note {
  margin: 0 0 8px;
  padding: 8px 12px;
  border-radius: var(--r-md);
  background: var(--tile);
  font-size: var(--fs-sm);
  line-height: var(--lh);
  color: var(--text-2);
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.acts .btn {
  text-decoration: none;
}
@media (prefers-reduced-motion: reduce) {
  .chev {
    transition: none;
  }
}
</style>
