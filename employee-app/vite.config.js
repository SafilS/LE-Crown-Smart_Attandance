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
        name: 'LE-Crown Interiors',
        short_name: 'LE-Crown',
        description: 'LE-Crown Interiors · Verified Staff Attendance',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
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
        globIgnores: ['**/node_modules/**/*', 'wasm/**/*', 'models/**/*'],
        navigateFallbackDenylist: [/^\/api/, /^\/files/],
        runtimeCaching: [
          {
            urlPattern: /^\/(models|wasm)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ml-assets',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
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
    port: 5173,
    proxy,
    fs: { allow: [path.resolve(__dirname, '..')] },
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
    proxy,
  },
});
