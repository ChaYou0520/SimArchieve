<script setup>
import { computed, ref, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useFamilyStore } from './stores/familyStore'
import { applyTheme } from './utils/theme'

const route = useRoute()
const router = useRouter()
const store = useFamilyStore()
const fileInputRef = ref(null)

watchEffect(() => applyTheme(store.siteConfig.theme))

const activeMenu = computed(() =>
  route.path.startsWith('/character/') ? '/family-tree' : route.path,
)

const buildArchive = () => ({
  app: 'SimArchive',
  version: 1,
  exportedAt: new Date().toISOString(),
  data: {
    siteConfig: store.siteConfig,
    characters: store.characters,
    relationships: store.relationships ?? [],
    treeOffsets: store.treeOffsets ?? {},
    stories: store.stories ?? [],
    houses: store.houses ?? [],
  },
})

const exportArchive = () => {
  const text = JSON.stringify(buildArchive(), null, 2)
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const map = (store.siteConfig.map || '').trim()
  const family = (store.siteConfig.familyName || '存档').trim()
  const archiveName = `${map ? `${map}的` : ''}${family}`.replace(
    /[\\/:*?"<>|]/g,
    '',
  )
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate(),
  )}${pad(now.getHours())}${pad(now.getMinutes())}`
  link.href = url
  link.download = `${archiveName}-${stamp}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  ElMessage.success('存档已导出')
}

const normalizeArchive = (raw) => {
  const data = raw?.data && typeof raw.data === 'object' ? raw.data : raw
  if (!data || !Array.isArray(data.characters)) return null
  const validCharacters = data.characters.every(
    (item) => item && typeof item === 'object' && item.id,
  )
  if (!validCharacters) return null
  return {
    siteConfig:
      data.siteConfig && typeof data.siteConfig === 'object'
        ? {
            title: 'SimArchive',
            map: '',
            familyName: '',
            familyNames: {},
            familyHeads: {},
            mainFamilyKey: '',
            theme: 'warm',
            profileOptions: {},
            headOfFamily: '',
            generationHeads: {},
            generation: 1,
            ...data.siteConfig,
          }
        : null,
    characters: data.characters,
    relationships: Array.isArray(data.relationships)
      ? data.relationships
      : [],
    treeOffsets:
      data.treeOffsets && typeof data.treeOffsets === 'object'
        ? data.treeOffsets
        : {},
    stories: Array.isArray(data.stories) ? data.stories : [],
    houses: Array.isArray(data.houses) ? data.houses : [],
  }
}

const pickImportFile = () => {
  fileInputRef.value?.click()
}

const handleImportFile = async (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  let raw
  try {
    raw = JSON.parse(await file.text())
  } catch {
    ElMessage.error('导入失败：文件不是有效的 JSON')
    return
  }

  const data = normalizeArchive(raw)
  if (!data) {
    ElMessage.error('导入失败：存档格式不正确或已损坏')
    return
  }

  const characterCount = store.characters.length
  const storyCount = (store.stories ?? []).length
  try {
    await ElMessageBox.confirm(
      `将用「${file.name}」覆盖当前存档（${characterCount} 位人物、${storyCount} 个故事节点），此操作不可撤销。`,
      '导入存档',
      {
        confirmButtonText: '导入并覆盖',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }

  store.siteConfig = data.siteConfig ?? {}
  store.characters = data.characters
  store.relationships = data.relationships
  store.treeOffsets = data.treeOffsets
  store.stories = data.stories
  store.houses = data.houses

  if (route.path.startsWith('/character/')) {
    const id = route.params.id
    if (!data.characters.some((item) => item.id === id)) router.push('/')
  }
  ElMessage.success('存档已导入')
}
</script>

<template>
  <el-container class="app-layout">
    <el-header class="app-header" height="60px">
      <div class="header-inner">
        <el-menu
          :default-active="activeMenu"
          mode="horizontal"
          router
          :ellipsis="false"
          class="app-nav"
        >
          <el-menu-item index="/">首页</el-menu-item>
          <el-menu-item index="/members">成员</el-menu-item>
          <el-menu-item index="/family-tree">族谱</el-menu-item>
          <el-menu-item index="/stories">故事</el-menu-item>
          <el-menu-item index="/houses">住址</el-menu-item>
          <el-menu-item index="/admin">后台</el-menu-item>
        </el-menu>
        <div class="header-actions">
          <el-button size="small" round plain @click="exportArchive">
            导出存档
          </el-button>
          <el-button size="small" round plain @click="pickImportFile">
            导入存档
          </el-button>
          <input
            ref="fileInputRef"
            type="file"
            accept=".json,application/json"
            class="import-input"
            @change="handleImportFile"
          />
        </div>
      </div>
    </el-header>

    <el-main class="app-main">
      <router-view />
    </el-main>
  </el-container>
</template>

<style scoped>
.app-layout {
  min-height: 100svh;
}

.app-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 0 24px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 100%;
}

.app-nav {
  flex: 1;
  min-width: 0;
  height: 100%;
  border-bottom: none;
}

.header-actions {
  display: flex;
  flex: none;
  gap: 8px;
}

.import-input {
  display: none;
}

.app-main {
  padding: 84px 24px 24px;
}
</style>
