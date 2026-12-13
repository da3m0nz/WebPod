<script setup lang="ts">
import { ref } from 'vue';
import { addGoogleFont, addLocalFont, GOOGLE_FONTS, installedFonts } from '@/shared/custom-fonts';
import Icon from './Icon.vue';

/** Add a font from Google Fonts or one installed on the computer. */
const google = ref<string>(GOOGLE_FONTS[0]);
const local = ref('');
const installed = ref<string[] | null>(null);
const busy = ref<'google' | 'local' | null>(null);
const message = ref('');
const failed = ref(false);
const canList = 'queryLocalFonts' in globalThis;

async function run(kind: 'google' | 'local', job: () => Promise<{ name: string }>) {
  busy.value = kind;
  message.value = '';
  failed.value = false;
  try {
    const info = await job();
    message.value = `«${info.name}» اضافه شد و در فهرست قلم‌ها آمد.`;
    if (kind === 'local') local.value = '';
  } catch (err) {
    failed.value = true;
    message.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = null;
  }
}

async function listInstalled() {
  installed.value = await installedFonts();
  if (!installed.value.length) message.value = 'مرورگر فهرست قلم‌ها را نداد؛ نام قلم را بنویسید.';
}
</script>

<template>
  <div class="add">
    <div class="row">
      <span class="lead"><Icon name="cloud" :size="18" /></span>
      <span class="text"><span class="label">از Google Fonts</span><small>قلم‌هایی که حروف فارسی دارند؛ یک بار دانلود و همین‌جا نگه داشته می‌شود.</small></span>
      <span class="control">
        <input v-model="google" type="text" list="wp-google-fonts" dir="ltr" aria-label="نام قلم در Google Fonts" />
        <datalist id="wp-google-fonts"><option v-for="f in GOOGLE_FONTS" :key="f" :value="f" /></datalist>
        <button class="btn sm" type="button" :disabled="!!busy" @click="run('google', () => addGoogleFont(google))">
          <Icon name="download" :size="16" />{{ busy === 'google' ? 'در حال دانلود…' : 'افزودن' }}
        </button>
      </span>
    </div>
    <div class="row">
      <span class="lead"><Icon name="monitor" :size="18" /></span>
      <span class="text"><span class="label">قلم نصب‌شده روی رایانه</span><small>مثل B Nazanin یا IRANSans، اگر روی رایانه‌تان نصب است.</small></span>
      <span class="control">
        <select v-if="installed?.length" v-model="local" aria-label="قلم‌های نصب‌شده">
          <option value="" disabled>انتخاب کنید</option>
          <option v-for="f in installed" :key="f" :value="f">{{ f }}</option>
        </select>
        <input v-else v-model="local" type="text" dir="auto" placeholder="نام قلم" aria-label="نام قلم نصب‌شده" />
        <button v-if="canList && !installed?.length" class="btn sm" type="button" @click="listInstalled"><Icon name="monitor" :size="16" />فهرست</button>
        <button class="btn sm" type="button" :disabled="!!busy || !local.trim()" @click="run('local', () => addLocalFont(local))">
          <Icon name="plus" :size="16" />افزودن
        </button>
      </span>
    </div>
    <p v-if="message" class="msg" :class="{ error: failed }" role="status">{{ message }}</p>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 16px;
  flex-wrap: wrap;
}
.row + .row {
  border-top: 1px solid var(--border);
}
.lead {
  display: grid;
  color: var(--icon);
}
.text {
  flex: 1;
  min-width: 200px;
  display: flex;
  flex-direction: column;
}
.label {
  font-size: var(--fs-base);
}
small {
  font-size: var(--fs-md);
  color: var(--text-2);
}
.control {
  display: flex;
  gap: 8px;
  align-items: center;
}
.control input,
.control select {
  width: 200px;
}
.msg {
  margin: 0;
  padding: 0 16px 12px;
  font-size: var(--fs-md);
  color: var(--accent-strong);
}
.msg.error {
  color: var(--danger);
}
</style>
