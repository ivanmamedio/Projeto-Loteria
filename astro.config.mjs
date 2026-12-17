import { defineConfig } from 'astro/config';
import { AstroPWAIntegration } from '@vite-pwa/astro';

export default defineConfig({
  site: 'https://ivanmamedio.github.io',
  base: '/Projeto-Loteria',
  output: 'static',
  build: {
    assets: 'assets',
    cssCodeSplit: false,
  },
  integrations: [
    AstroPWAIntegration({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Jogo na Hora',
        short_name: 'Jogo na Hora',
        description: 'Gerador gratuito de combinações de loteria com estratégias descritivas baseadas em dados oficiais da Caixa. Sem promessas falsas, 100% transparente.',
        start_url: '/Projeto-Loteria/',
        display: 'standalone',
        background_color: '#f7fdf7',
        theme_color: '#007A33',
        orientation: 'portrait-primary',
        icons: [
          {
            src: '/Projeto-Loteria/assets/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/Projeto-Loteria/assets/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ],
        categories: ['utilities', 'education'],
        lang: 'pt-BR',
        dir: 'ltr'
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        globIgnores: ['data/**'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'dados-loterias',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
        ],
      }
    })
  ],
  vite: {
    build: {
      cssCodeSplit: false,
    },
    worker: {
      format: 'es',
      plugins: []
    },
    optimizeDeps: {
      exclude: ['@vite-pwa/astro']
    }
  },
});