import { createApp } from 'vue'
import './assets/main.css'
import App from './App.vue'
import { activeLang, installI18nDomTranslator, t } from './i18n'
import { hydrateAuthSession } from './stores/auth'

const app = createApp(App)

app.config.globalProperties.$t = t
app.config.globalProperties.$lang = activeLang

app.mount('#app')
installI18nDomTranslator()
void hydrateAuthSession()
