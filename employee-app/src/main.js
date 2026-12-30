import { createApp } from 'vue';
import { createPinia } from 'pinia';
import '@fontsource-variable/inter';
import { initTheme, initPwaInstall } from '@shared-ui';
import App from './App.vue';
import router from './router.js';
import './style.css';

initTheme();
initPwaInstall();

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.mount('#app');
