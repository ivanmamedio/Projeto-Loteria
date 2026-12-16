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
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json,webmanifest}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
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