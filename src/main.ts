import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { listenForInstall } from './composables/useInstall'

listenForInstall()

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

// Production builds precache their complete app shell for offline reopening.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .catch(() => {
      // Browsing remains available when a browser disallows service workers.
    })
}
