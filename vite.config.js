import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  // dice-box carga sus mundos 3D con import() relativos y crea workers: si
  // Vite lo pre-empaqueta en desarrollo, esas rutas dejan de existir.
  optimizeDeps: { exclude: ['@3d-dice/dice-box'] },
  server: {
    port: 5174,
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
      // Sprites de las partidas: en local el back los guarda en su disco y
      // devuelve '/partida/<id>/spriteN.png' (en producción van a Supabase con
      // URL completa). Sin esto el front respondía con su index.html.
      '^/partida/': 'http://localhost:3001',
      // Lo mismo para las imágenes de los mapas de combate ('/mapas/<id>/…')
      '^/mapas/': 'http://localhost:3001',
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Separa el runtime (react, router, supabase, iconos) del código
        // propio: cambia mucho menos seguido, así que cachea aparte entre
        // despliegues en vez de invalidarse cada vez que se toca una página.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('react-router')) return 'vendor'
          if (id.includes('@supabase')) return 'supabase'
          if (id.includes('lucide-react')) return 'icons'
        },
      },
    },
  },
})
