<script setup>
import { reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useFamilyStore } from '../stores/familyStore'
import {
  DEFAULT_PROFILE_OPTIONS,
  PROFILE_OPTION_GROUPS,
  getProfileOptions,
} from '../utils/profileOptions'
import { DEFAULT_THEME, THEME_OPTIONS } from '../utils/theme'

const store = useFamilyStore()

const currentTheme = () =>
  THEME_OPTIONS.some((theme) => theme.key === store.siteConfig.theme)
    ? store.siteConfig.theme
    : DEFAULT_THEME

const options = () => getProfileOptions(store.siteConfig)
const drafts = reactive(
  Object.fromEntries(PROFILE_OPTION_GROUPS.map((group) => [group.key, ''])),
)

const saveGroup = (key, list) => {
  store.siteConfig.profileOptions = { ...options(), [key]: list }
}

const addOption = (group) => {
  const value = (drafts[group.key] ?? '').trim()
  if (!value) {
    ElMessage.warning('请输入选项内容')
    return
  }
  if (value.length > 20) {
    ElMessage.warning('选项内容不能超过 20 个字')
    return
  }
  const list = options()[group.key]
  if (list.includes(value)) {
    ElMessage.info('该选项已存在')
    return
  }
  saveGroup(group.key, [...list, value])
  drafts[group.key] = ''
}

const removeOption = (group, value) => {
  saveGroup(
    group.key,
    options()[group.key].filter((item) => item !== value),
  )
}

const resetGroup = async (group) => {
  try {
    await ElMessageBox.confirm(
      `将「${group.label}」恢复为默认选项，当前自定义内容会被清除。`,
      '恢复默认',
      { confirmButtonText: '恢复默认', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  saveGroup(group.key, [...DEFAULT_PROFILE_OPTIONS[group.key]])
  ElMessage.success('已恢复默认选项')
}

const resetAll = async () => {
  try {
    await ElMessageBox.confirm(
      '将把所有资料选项恢复为默认值，当前自定义内容会被清除。',
      '恢复全部默认',
      {
        confirmButtonText: '恢复全部',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  store.siteConfig.profileOptions = Object.fromEntries(
    Object.entries(DEFAULT_PROFILE_OPTIONS).map(([key, list]) => [
      key,
      [...list],
    ]),
  )
  ElMessage.success('已恢复全部默认选项')
}
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <h1 class="page-title">后台</h1>
      <p class="page-subtitle">
        调整网页主题色，管理人物档案里可填写的选项
      </p>
      <div class="head-actions">
        <el-button type="primary" plain round @click="resetAll">
          恢复全部默认
        </el-button>
      </div>
    </header>

    <div class="option-grid">
      <el-card class="option-card theme-card" shadow="never">
        <template #header>
          <div class="option-head">
            <span class="option-mark" />
            <div class="option-head-text">
              <span class="option-label">主题色</span>
              <span class="option-hint">
                选择后立即应用，并随存档一起保存
              </span>
            </div>
          </div>
        </template>

        <div class="theme-swatches">
          <button
            v-for="theme in THEME_OPTIONS"
            :key="theme.key"
            type="button"
            class="theme-swatch"
            :class="{ active: currentTheme() === theme.key }"
            :aria-pressed="currentTheme() === theme.key"
            @click="store.siteConfig.theme = theme.key"
          >
            <span
              class="theme-dot"
              :style="{ background: theme.primary }"
              aria-hidden="true"
            />
            <span class="theme-name">{{ theme.label }}</span>
            <span v-if="currentTheme() === theme.key" class="theme-check">
              ✓
            </span>
          </button>
        </div>
      </el-card>

      <el-card
        v-for="group in PROFILE_OPTION_GROUPS"
        :key="group.key"
        class="option-card"
        shadow="never"
      >
        <template #header>
          <div class="option-head">
            <span class="option-mark" />
            <div class="option-head-text">
              <span class="option-label">{{ group.label }}</span>
              <span class="option-hint">{{ group.hint }}</span>
            </div>
            <el-button
              link
              size="small"
              class="reset-link"
              @click="resetGroup(group)"
            >
              恢复默认
            </el-button>
          </div>
        </template>

        <div class="option-tags">
          <el-tag
            v-for="item in options()[group.key]"
            :key="item"
            closable
            round
            effect="plain"
            class="option-tag"
            @close="removeOption(group, item)"
          >
            {{ item }}
          </el-tag>
          <span v-if="!options()[group.key].length" class="option-empty">
            还没有选项
          </span>
        </div>

        <div class="option-add">
          <el-input
            v-model="drafts[group.key]"
            size="small"
            maxlength="20"
            :placeholder="`添加${group.label}选项`"
            @keyup.enter="addOption(group)"
          />
          <el-button
            size="small"
            type="primary"
            plain
            round
            @click="addOption(group)"
          >
            添加
          </el-button>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.admin-page {
  max-width: 1160px;
  margin: 0 auto;
  padding-bottom: 16px;
}

.page-head {
  position: relative;
  margin-bottom: 20px;
  text-align: center;
}

.page-title {
  margin: 0 0 8px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--sa-heading);
}

.page-subtitle {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.12em;
  color: var(--sa-accent-muted);
}

.head-actions {
  position: absolute;
  top: 12px;
  right: 0;
}

.option-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 20px;
}

.option-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid #eef0f4;
  border-radius: 16px;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
}

.option-card :deep(.el-card__body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.theme-card {
  grid-column: 1 / -1;
}

.theme-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.theme-swatch {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border: 1px solid #e3e8ef;
  border-radius: 999px;
  background: #fff;
  font-family: inherit;
  font-size: 14px;
  color: #3a4658;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.theme-swatch:hover {
  border-color: var(--sa-accent-border-hover);
}

.theme-swatch.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  box-shadow: 0 0 0 3px var(--sa-accent-ring);
  font-weight: 600;
  color: var(--sa-accent-strong);
}

.theme-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
}

.theme-check {
  color: var(--el-color-primary);
  font-weight: 700;
}

.option-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.option-mark {
  flex: none;
  width: 4px;
  height: 16px;
  margin-top: 3px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--sa-accent-gradient-start), var(--sa-accent-gradient-end));
}

.option-head-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.option-label {
  font-weight: 600;
  color: #3a4658;
}

.option-hint {
  font-size: 12px;
  font-weight: 400;
  color: #a8b0bd;
}

.reset-link {
  flex: none;
  margin-left: auto;
  --el-button-text-color: var(--sa-accent);
  --el-button-hover-link-text-color: var(--sa-accent-strong);
  font-weight: 400;
}

.option-tags {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  align-content: flex-start;
  gap: 8px;
  min-height: 32px;
  max-height: 152px;
  padding-right: 6px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #d7dde7 transparent;
}

.option-tags::-webkit-scrollbar {
  width: 6px;
}

.option-tags::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: #d7dde7;
}

.option-tags::-webkit-scrollbar-track {
  background: transparent;
}

.option-tag {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.option-empty {
  font-size: 13px;
  color: #a8b0bd;
}

.option-add {
  display: flex;
  gap: 8px;
  margin-top: auto;
  padding-top: 14px;
}

.option-add :deep(.el-input) {
  flex: 1;
}
</style>
