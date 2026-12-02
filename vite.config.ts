import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Content-Security-Policy direkt im fertigen index.html – so greift sie bei jedem Hoster,
 * nicht nur hinter dem mitgelieferten nginx (der sie zusätzlich als Header setzt, siehe
 * docker/security-headers.inc; beide Fassungen gleich halten). Nur im Build: der
 * Entwicklungsserver braucht Inline-Skripte für das Nachladen von Änderungen.
 */
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self'; worker-src 'self'; manifest-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"

/**
 * Desktop-Build (Tauri setzt diese Variable beim Bauen): Dort gibt es keinen Service Worker –
 * die Dateien stecken ohnehin im Programm – und die CSP kommt aus src-tauri/tauri.conf.json.
 */
const isDesktopBuild = !!process.env.TAURI_ENV_PLATFORM

const cspMeta = (): Plugin => ({
  name: 'phase6-csp-meta',
  apply: 'build',
  transformIndexHtml: () => isDesktopBuild ? [] : [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    cspMeta(),
    // Offline spielbar und installierbar (Desktop & Mobil)
    VitePWA({
      disable: isDesktopBuild,
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Phase Six: NEXUS – Labyrinth',
        short_name: 'Phase Six',
        description: 'Rundenbasiertes Sci-Fi-Horror-Labyrinth mit taktischem Würfelkampf.',
        lang: 'de',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'any',
        background_color: '#05040a',
        theme_color: '#05040a',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
})
