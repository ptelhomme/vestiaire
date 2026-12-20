import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.png', 'logo.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Vestiaire · Uniformes de l\u2019hôtel',
        short_name: 'Vestiaire',
        description: 'Dotation en uniformes des collaborateurs et stock du vestiaire',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: "#1d2b36",
        theme_color: '#1d2b36',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], maximumFileSizeToCacheInBytes: 6_000_000 },
    }),
  ],
  build: { chunkSizeWarningLimit: 2000 },
})
