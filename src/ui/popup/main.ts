import { createApp } from 'vue';
import '../theme.css';
import App from './App.vue';

document.documentElement.lang = chrome.i18n.getUILanguage().split('-')[0] ?? 'fa';
document.documentElement.dir = chrome.i18n.getMessage('@@bidi_dir') || 'rtl';
createApp(App).mount('#app');
