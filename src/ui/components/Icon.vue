<script lang="ts">
/** Line icons from Lucide (ISC licence, https://lucide.dev), one name per use in WebPod. */
import {
  AppWindow, ArrowLeftRight, ArrowUpRight, Baseline, Camera, Check, ChevronDown, ClipboardCheck, Copy, Crop, Download,
  Droplet, ExternalLink, FileText, Globe, House, Info, Keyboard, Languages, Minus, Monitor, Moon, MousePointerClick,
  Palette, Pencil, Plus, Power, Redo2, Scan, Settings, ShieldCheck, Square, Sun, TextAlignEnd, Trash2, Type, Undo2,
  Upload, X,
} from 'lucide-vue-next';

const ICONS = {
  settings: Settings, rtl: TextAlignEnd, type: Type, translate: Languages, camera: Camera, region: Scan,
  visible: AppWindow, page: FileText, palette: Palette, info: Info, globe: Globe, copy: Copy, check: Check,
  plus: Plus, upload: Upload, trash: Trash2, sun: Sun, moon: Moon, monitor: Monitor, keyboard: Keyboard,
  chevron: ChevronDown, external: ExternalLink, shield: ShieldCheck, x: X, power: Power, home: House,
  clipboard: ClipboardCheck, cursor: MousePointerClick, swap: ArrowLeftRight, arrow: ArrowUpRight, rect: Square,
  line: Minus, pen: Pencil, text: Baseline, blur: Droplet, crop: Crop, undo: Undo2, redo: Redo2, download: Download,
} as const;

export type IconName = keyof typeof ICONS;
</script>

<script setup lang="ts">
defineProps<{ name: IconName; size?: number }>();
</script>

<template>
  <component :is="ICONS[name]" :size="size ?? 18" :stroke-width="1.75" aria-hidden="true" />
</template>
