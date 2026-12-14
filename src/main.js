import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createPersistedState } from 'pinia-plugin-persistedstate'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import './style.css'
import App from './App.vue'
import router from './router'
import { createAsyncStorage } from './utils/db'

const storage = createAsyncStorage()

const pinia = createPinia()
pinia.use(createPersistedState({ storage, debug: true }))

const app = createApp(App)
app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn })

storage.ready.finally(() => app.mount('#app'))
