import { createApp } from 'vue';
import '../theme.css';
import { useAppearance } from '../appearance';
import App from './App.vue';

useAppearance();
createApp(App).mount('#app');
