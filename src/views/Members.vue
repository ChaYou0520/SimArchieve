<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import CharacterForm from '../components/CharacterForm.vue'
import { useFamilyStore } from '../stores/familyStore'
import {
  deleteCharacter,
  renameHeadReferences,
} from '../utils/familyActions'
import { getGenerationHeads } from '../utils/familyHeads'
import { getSurname, isRobot } from '../utils/relations'
import { toChineseNumber } from '../utils/chineseNumber'
import { getAvatarStyle, getProfilePhoto } from '../utils/profilePhoto'

const store = useFamilyStore()
const router = useRouter()

const search = ref('')
const normalizedQuery = computed(() => search.value.trim())

const members = computed(() => {
  const query = normalizedQuery.value
  if (!query) return store.characters
  return store.characters.filter((character) =>
    [
      character.name,
      getSurname(character),
      character.ageStage,
      character.species,
    ]
      .filter(Boolean)
      .some((text) => String(text).includes(query)),
  )
})

const surnameLabel = (surname) =>
  surname === '未记录' ? '未记录姓氏' : `${surname}`

const surnameGroups = computed(() => {
  const groups = new Map()
  for (const character of members.value) {
    const surname = getSurname(character) || '未记录'
    if (!groups.has(surname)) groups.set(surname, [])
    groups.get(surname).push(character)
  }
  return [...groups.entries()]
    .map(([surname, groupMembers]) => ({
      surname,
      members: groupMembers,
    }))
    .sort((a, b) => a.surname.localeCompare(b.surname, 'zh-Hans-CN'))
})

const generationHeads = computed(() => getGenerationHeads(store.siteConfig))
const headGenerationsOf = (character) =>
  generationHeads.value
    .filter((head) => head.name === character.name)
    .map((head) => head.generation)

const openCharacter = (id) => router.push(`/character/${id}`)

const showForm = ref(false)

const openAdd = () => {
  showForm.value = true
}

const saveCharacter = (character) => {
  const index = store.characters.findIndex((item) => item.id === character.id)
  const previous = index === -1 ? null : store.characters[index]
  if (previous && previous.name !== character.name) {
    renameHeadReferences(store, previous.name, character.name)
  }
  if (index === -1) store.characters.push(character)
  else store.characters.splice(index, 1, character)
  ElMessage.success(index === -1 ? '人物已添加' : '人物已更新')
}

const removeDialogVisible = ref(false)
const removeTargetId = ref('')

const openRemoveDialog = () => {
  removeTargetId.value = ''
  removeDialogVisible.value = true
}

const confirmRemove = async () => {
  const current = store.characters.find(
    (character) => character.id === removeTargetId.value,
  )
  if (!current) {
    ElMessage.info('请先选择要删除的人物')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定删除人物「${current.name}」吗？此操作不可撤销。`,
      '删除人物',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  deleteCharacter(store, current.id)
  removeDialogVisible.value = false
  removeTargetId.value = ''
  ElMessage.success('人物已删除')
}
</script>

<template>
  <div class="members-page">
    <header class="page-head">
      <div>
        <h1 class="page-title">成员</h1>
        <p class="page-subtitle">
          目前添加的全部成员
          <span class="member-total">{{ store.characters.length }}</span>
        </p>
      </div>
      <div class="head-actions">
        <el-input
          v-model="search"
          clearable
          class="member-search"
          placeholder="搜索姓名、姓氏、年龄段或种族"
        />
        <el-button type="primary" plain round @click="openAdd">
          添加人物
        </el-button>
        <el-button type="danger" plain round @click="openRemoveDialog">
          删除人物
        </el-button>
      </div>
    </header>

    <div v-if="surnameGroups.length" class="surname-groups">
      <section
        v-for="group in surnameGroups"
        :key="group.surname"
        class="surname-group"
      >
        <h2 class="surname-title">
          <span class="surname-mark" />
          {{ surnameLabel(group.surname) }}
          <span class="surname-count">{{ group.members.length }} 人</span>
        </h2>

        <div class="member-grid">
          <button
            v-for="character in group.members"
            :key="character.id"
            type="button"
            class="member-card"
            @click="openCharacter(character.id)"
          >
            <el-avatar
              :size="48"
              class="member-avatar"
              :class="{
                'is-deceased': character.deceased,
                'is-family-head': headGenerationsOf(character).length,
              }"
              :src="getProfilePhoto(character)"
              :style="getAvatarStyle(character.name)"
            >
              {{ character.name?.[0] }}
            </el-avatar>
            <div class="member-main">
              <span class="member-name" :title="character.name">
                {{ character.name }}
              </span>
              <div class="member-tags">
                <el-tag size="small" effect="plain" round>
                  {{ getSurname(character) }}家族
                </el-tag>
                <el-tag
                  v-if="character.ageStage && !isRobot(character)"
                  size="small"
                  effect="plain"
                  round
                >
                  {{ character.ageStage }}
                </el-tag>
                <el-tag
                  v-if="isRobot(character) && character.quality"
                  size="small"
                  effect="plain"
                  round
                >
                  品质{{ character.quality }}级
                </el-tag>
                <el-tag
                  v-if="character.deceased"
                  size="small"
                  effect="plain"
                  round
                  type="info"
                >
                  已故
                </el-tag>
                <el-tag
                  v-for="generation in headGenerationsOf(character)"
                  :key="generation"
                  size="small"
                  effect="plain"
                  round
                  class="member-head"
                >
                  第{{ toChineseNumber(generation) }}代 家主
                </el-tag>
              </div>
            </div>
            <span class="member-arrow" aria-hidden="true">›</span>
          </button>
        </div>
      </section>
    </div>
    <el-empty
      v-else
      :description="normalizedQuery ? '没有匹配的成员' : '还没有添加成员'"
      :image-size="96"
    />

    <CharacterForm v-model="showForm" @submit="saveCharacter" />

    <el-dialog
      v-model="removeDialogVisible"
      title="删除人物"
      width="420px"
      align-center
      :close-on-click-modal="false"
    >
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="选择要删除的人物">
          <el-select
            v-model="removeTargetId"
            filterable
            clearable
            placeholder="搜索并选择人物"
            style="width: 100%"
          >
            <el-option
              v-for="character in store.characters"
              :key="character.id"
              :label="character.name"
              :value="character.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button round @click="removeDialogVisible = false">取消</el-button>
        <el-button
          type="danger"
          round
          :disabled="!removeTargetId"
          @click="confirmRemove"
        >
          删除
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.members-page {
  max-width: 1160px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.page-title {
  margin: 0;
  font-size: 24px;
  color: var(--sa-heading);
}

.page-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--sa-accent-muted);
}

.member-total {
  display: inline-block;
  margin-left: 6px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--sa-accent-surface);
  color: var(--sa-accent);
  font-weight: 600;
  line-height: 20px;
}

.head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.member-search {
  width: 240px;
  max-width: 100%;
  margin-right: 12px;
}

.surname-groups {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.surname-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 12px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 18px;
  color: var(--sa-accent-deep);
}

.surname-mark {
  width: 4px;
  height: 18px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--sa-accent-gradient-start), var(--sa-accent-gradient-end));
}

.surname-count {
  font-family: inherit;
  font-size: 12px;
  font-weight: 400;
  color: var(--sa-accent-muted);
}

.member-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

.member-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--sa-accent-border-soft);
  border-radius: 14px;
  background: #fff;
  color: var(--sa-heading);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease,
    box-shadow 0.18s ease, transform 0.18s ease;
}

.member-card:hover,
.member-card:focus-visible {
  border-color: var(--sa-accent-border);
  background: #fff;
  box-shadow: 0 8px 20px color-mix(in srgb, var(--sa-accent) 12%, transparent);
  transform: translateY(-1px);
  outline: none;
}

.member-avatar {
  flex: none;
}

.member-avatar.is-family-head {
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 4px var(--sa-accent),
    0 0 0 6px var(--sa-accent-ring);
}

.member-avatar.is-deceased {
  filter: grayscale(0.7);
  opacity: 0.8;
}

.member-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}

.member-name {
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.member-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.member-head {
  color: var(--sa-accent);
  border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.member-arrow {
  flex: none;
  color: var(--sa-accent-muted);
  font-size: 20px;
  line-height: 1;
}
</style>
