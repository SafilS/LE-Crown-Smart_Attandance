import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiTarget = process.env.VITE_API_TARGET || 'http://127.0.0.1:8080';

const proxy = {
  '/api': { target: apiTarget, changeOrigin: false },
  '/files': { target: apiTarget, changeOrigin: false },
};

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'icons/*.png'],
      manifest: {
        name: 'LE-Crown Interiors Admin',
        short_name: 'LE-Crown Admin',
        description: 'LE-Crown Interiors · Attendance Control Panel',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#111315',
        background_color: '#111315',
        icons: [
          { src: '/icons/Icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/Icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/Icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/Icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/api/, /^\/files/],
        runtimeCaching: [
          {
            urlPattern: /^\/(api|files)\//,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared/src'),
      '@shared-ui': path.resolve(__dirname, '../shared/ui'),
      vue: path.resolve(__dirname, 'node_modules/vue'),
      'lucide-vue-next': path.resolve(__dirname, 'node_modules/lucide-vue-next'),
    },
    dedupe: ['vue'],
  },
  server: {
    host: '127.0.0.1',
    port: 5174,
    proxy,
    fs: { allow: [path.resolve(__dirname, '..')] },
  },
  preview: {
    host: '127.0.0.1',
    port: 5174,
    proxy,
  },
});
