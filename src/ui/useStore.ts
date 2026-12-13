import { ref, toRaw, watch, type Ref } from 'vue';
import type { Store } from '@/shared/store';

/** Reactive settings for one module: loaded once, saved on every change, refreshed when another page saves. */
export function useStore<T extends object>(store: Store<T>): Ref<T | null> {
  const state = ref(null) as Ref<T | null>;
  let echo = '';
  void store.load().then((value) => {
    state.value = value;
    watch(
      state,
      (next) => {
        if (!next) return;
        const plain = structuredClone(toRaw(next));
        echo = JSON.stringify(plain);
        void store.save(plain);
      },
      { deep: true },
    );
  });
  store.watch((value) => {
    if (JSON.stringify(value) !== echo) state.value = value;
  });
  return state;
}
