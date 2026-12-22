import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages phục vụ ở /<tên-repo>/ ; đổi bằng biến BASE khi build nếu repo đổi tên.
const base = process.env.BASE ?? '/doc-sach-song-ngu/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Đọc sách song ngữ',
        short_name: 'Song ngữ',
        description: 'Đọc sách y khoa song ngữ Anh–Việt và ôn từ vựng chuyên ngành',
        lang: 'vi',
        theme_color: '#0f766e',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['books/**', 'dict/**'],
        runtimeCaching: [
          {
            // Bài JSON + mục lục: lấy bản mới khi có mạng, offline thì dùng bản đã lưu.
            urlPattern: ({ url }) => url.pathname.includes('/books/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: { cacheName: 'books-json', networkTimeoutSeconds: 4 },
          },
          {
            // Từ điển: tải theo nhu cầu, lưu lại để tra offline.
            urlPattern: ({ url }) => url.pathname.includes('/dict/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'dict', expiration: { maxEntries: 600 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/books/') && /\.(webp|png|jpe?g|svg)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'books-img', expiration: { maxEntries: 3000 } },
          },
        ],
      },
    }),
  ],
})
