// Configuration de Vite (l'outil qui lance le site en local et le construit)
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { templateCompilerOptions } from '@tresjs/core'

export default defineConfig({
  // Sur GitHub Pages, le site est servi sous /nuit_de_l-info-2026-/ (Vercel et local : à la racine)
  base: process.env.GITHUB_PAGES ? '/nuit_de_l-info-2026-/' : '/',
  plugins: [
    // templateCompilerOptions dit à Vue que les balises <TresMesh>, <TresBoxGeometry>...
    // sont des objets 3D gérés par TresJS, et pas des balises HTML inconnues.
    vue({ ...templateCompilerOptions }),
    tailwindcss(),
  ],
  server: {
    // Chat avec la mascotte : /rag/... → serveur Python du RAG (uv run python -m src.serveur_rag)
    proxy: {
      '/rag': { target: 'http://127.0.0.1:8001', rewrite: (chemin) => chemin.replace(/^\/rag/, '') },
    },
  },
})
