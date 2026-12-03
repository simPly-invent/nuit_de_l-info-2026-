import { createApp } from 'vue'
import App from './App.vue'
import router from './router.js'

// Polices servies par le site lui-même (pas besoin d'internet pour les charger)
import '@fontsource/work-sans/400'
import '@fontsource/work-sans/600'
import '@fontsource/space-mono/400'
import '@fontsource/space-mono/700'
import '@fontsource/big-shoulders-display/800'
import './style.css'

createApp(App).use(router).mount('#app')
