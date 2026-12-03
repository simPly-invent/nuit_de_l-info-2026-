// Configuration de Vite (l'outil qui lance le site en local et le construit)
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { templateCompilerOptions } from '@tresjs/core'

export default defineConfig({
  plugins: [
    // templateCompilerOptions dit à Vue que les balises <TresMesh>, <TresBoxGeometry>...
    // sont des objets 3D gérés par TresJS, et pas des balises HTML inconnues.
    vue({ ...templateCompilerOptions }),
    tailwindcss(),
  ],
})
