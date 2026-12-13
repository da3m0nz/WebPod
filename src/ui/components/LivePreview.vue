<script setup lang="ts">
import { computed } from 'vue';
import type { RtlSettings } from '@/shared/settings';

/** Sample Persian text set with the current RTL font and readability settings. */
const props = defineProps<{ s: RtlSettings }>();
const style = computed(() => {
  const s = props.s;
  const st: Record<string, string> = {};
  if (s.fontEnabled) st.fontFamily = `'WebPod Preview ${s.font}', Vazirmatn`;
  if (s.readabilityEnabled) {
    st.fontSize = `${s.fontSize}px`;
    st.lineHeight = String(s.lineHeight);
    st.fontWeight = String(s.fontWeight);
    st.letterSpacing = `${s.letterSpacing}px`;
    if (s.justify) st.textAlign = 'justify';
  }
  return st;
});
const digits = computed(() => (props.s.digits === 'fa' ? '۲۰۲۶' : props.s.digits === 'ar' ? '٢٠٢٦' : '2026'));
</script>

<template>
  <figure class="preview">
    <figcaption>پیش‌نمایش زنده</figcaption>
    <p :style="style">
      وب‌پاد خواندن متن فارسی را در سایت‌هایی مثل <span dir="ltr">ChatGPT</span> و <span dir="ltr">GitHub</span> آسان‌تر
      می‌کند؛ کلمه‌های انگلیسی سر جایشان می‌مانند و عددها، مثل {{ digits }}، درست نمایش داده می‌شوند.
    </p>
  </figure>
</template>

<style scoped>
.preview {
  margin: 0;
  padding: 16px 20px 18px;
  border-radius: var(--radius);
  background: var(--accent-soft);
  border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
}
figcaption {
  margin-bottom: 6px;
  font-size: var(--fs-sm);
  font-weight: 500;
  color: var(--accent-strong);
}
p {
  margin: 0;
  font-size: var(--fs-lg);
  line-height: var(--lh-read);
  color: var(--text);
}
</style>
