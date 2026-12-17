<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import StoryContent from '../components/StoryContent.vue'
import StoryForm from '../components/StoryForm.vue'
import { useFamilyStore } from '../stores/familyStore'
import { getFamilyMemberIds } from '../utils/familyTreeLayout'
import { getGenerationHeads } from '../utils/familyHeads'
import {
  assignStorySequence,
  getOrderedStories,
  normalizeStorySequence,
} from '../utils/storySequence'
import { parseChineseNumber, toChineseNumber } from '../utils/chineseNumber'
import { getProfilePhoto } from '../utils/profilePhoto'
import { isRobot } from '../utils/relations'

const store = useFamilyStore()
const router = useRouter()

const openCharacter = (id) => router.push(`/character/${id}`)

const heroTitle = computed(
  () => `${store.siteConfig.map}的${store.siteConfig.familyName}`,
)

const generationCn = computed(() => toChineseNumber(store.siteConfig.generation ?? 1))

const generationLabel = computed(() => `当前：第${generationCn.value}代`)

const generationHeads = computed(() =>
  getGenerationHeads(store.siteConfig),
)

const headGenerationsOf = (character) =>
  generationHeads.value
    .filter((head) => head.name === character.name)
    .map((head) => head.generation)

const stageLabel = (character) =>
  isRobot(character) && character.quality
    ? `品质${character.quality}级`
    : character.ageStage

const familyMembers = computed(() => {
  const ids = getFamilyMemberIds(
    store.characters,
    store.relationships ?? [],
    store.siteConfig,
  )
  return store.characters.filter((character) => ids.has(character.id))
})

const stats = computed(() => [
  {
    label: '在世成员',
    value: familyMembers.value.filter((character) => !character.deceased)
      .length,
    color: '#5f9e7f',
  },
  { label: '故事节点', value: store.stories.length, color: '#b57676' },
  { label: '住址数量', value: store.houses.length, color: '#6b8cae' },
])

const showFamilyEdit = ref(false)
const familyDraft = reactive({
  familyName: '',
  map: '',
  generationHeads: [],
  generation: 1,
})

const openFamilyEdit = () => {
  const heads = getGenerationHeads(store.siteConfig)
  familyDraft.familyName = store.siteConfig.familyName
  familyDraft.map = store.siteConfig.map
  familyDraft.generationHeads = heads.length
    ? heads.map((head) => ({ ...head }))
    : [{ generation: store.siteConfig.generation ?? 1, name: '' }]
  familyDraft.generation = store.siteConfig.generation ?? 1
  showFamilyEdit.value = true
}

const addGenerationHead = () => {
  const generations = familyDraft.generationHeads.map(
    (head) => Number(head.generation) || 0,
  )
  familyDraft.generationHeads.push({
    generation: Math.max(0, ...generations) + 1,
    name: '',
  })
}

const removeGenerationHead = (index) => {
  familyDraft.generationHeads.splice(index, 1)
}

const saveFamilyInfo = () => {
  const heads = {}
  let duplicated = false
  for (const head of familyDraft.generationHeads) {
    const generation = Number(head.generation)
    const name = head.name?.trim()
    if (!name || !Number.isFinite(generation) || generation <= 0) continue
    const key = String(generation)
    if (heads[key]) duplicated = true
    heads[key] = name
  }
  store.siteConfig.generationHeads = heads
  store.siteConfig.familyName = familyDraft.familyName.trim()
  store.siteConfig.map = familyDraft.map.trim()
  store.siteConfig.generation = familyDraft.generation ?? 1
  store.siteConfig.headOfFamily =
    heads[String(store.siteConfig.generation)] ?? ''
  showFamilyEdit.value = false
  if (duplicated) ElMessage.warning('同一代存在多个家主，已保留最后一位')
}

const fetchHeadSuggestions = (query, cb) => {
  const keyword = (query ?? '').trim()
  cb(
    store.characters
      .map((item) => item.name)
      .filter((name) => name && (!keyword || name.includes(keyword)))
      .map((name) => ({ value: name })),
  )
}

const showStoryForm = ref(false)
const editingStory = ref(null)
const insertAfterStory = ref(null)
const deleteMode = ref(false)

const openStoryForm = (story = null, anchor = null) => {
  editingStory.value = story
  insertAfterStory.value = story ? null : anchor
  showStoryForm.value = true
}

const storyFormGeneration = computed(
  () =>
    insertAfterStory.value?.generation ??
    store.siteConfig.generation ??
    1,
)

const saveStory = (story) => {
  const index = store.stories.findIndex((item) => item.id === story.id)
  const anchorId = insertAfterStory.value?.id ?? ''
  if (index !== -1) {
    store.stories.splice(index, 1, story)
    normalizeStorySequence(store.stories)
  } else if (anchorId) {
    const anchorIndex = store.stories.findIndex(
      (item) => item.id === anchorId,
    )
    if (anchorIndex === -1) store.stories.unshift(story)
    else store.stories.splice(anchorIndex + 1, 0, story)

    const ordered = getOrderedStories(store.stories).filter(
      (item) => item.id !== story.id,
    )
    const sequenceAnchorIndex = ordered.findIndex(
      (item) => item.id === anchorId,
    )
    if (sequenceAnchorIndex === -1) ordered.push(story)
    else ordered.splice(sequenceAnchorIndex + 1, 0, story)
    assignStorySequence(ordered)
  } else {
    store.stories.unshift(story)
    normalizeStorySequence(store.stories)
  }
  insertAfterStory.value = null
}

const removeStory = async (story) => {
  try {
    await ElMessageBox.confirm(
      `确定删除故事节点「${story.timeLabel}」吗？`,
      '删除节点',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  const index = store.stories.findIndex((item) => item.id === story.id)
  if (index !== -1) store.stories.splice(index, 1)
  if (!store.stories.length) deleteMode.value = false
  else normalizeStorySequence(store.stories)
  ElMessage.success('节点已删除')
}

const avatarPalette = ['#e8b183', '#d98b7a', '#9db894', '#8fa7c4']

const avatarStyle = (index) => ({
  background: avatarPalette[index % avatarPalette.length],
})

const searchQuery = ref('')
const normalizedQuery = computed(() => searchQuery.value.trim())
const generationQuery = computed(() => {
  const query = normalizedQuery.value
  if (!query) return null
  const match = query.match(/^(?:第)?([一二三四五六七八九十两\d]+)代$/)
  if (!match) return null
  return parseChineseNumber(match[1])
})

const storyMembers = (story) => {
  const ids = Array.isArray(story?.characterIds) ? story.characterIds : []
  return ids
    .map((id) => store.characters.find((character) => character.id === id))
    .filter(Boolean)
}

const filteredStories = computed(() => {
  const query = normalizedQuery.value
  if (!query) return store.stories
  if (generationQuery.value != null) {
    return store.stories.filter(
      (story) => Number(story.generation) === generationQuery.value,
    )
  }
  return store.stories.filter((story) => {
    const texts = [
      story.title,
      story.timeLabel,
      story.houseName,
      story.houseAddress,
      String(story.content ?? '').replace(/<[^>]*>/g, ' '),
      ...(story.tags ?? []),
      ...storyMembers(story).map((member) => member.name),
    ]
    return texts.filter(Boolean).some((text) => String(text).includes(query))
  })
})

const filteredCharacters = computed(() => {
  const query = normalizedQuery.value
  if (!query) return familyMembers.value
  if (generationQuery.value != null) {
    const ids = new Set()
    for (const story of filteredStories.value) {
      for (const id of story.characterIds ?? []) ids.add(id)
    }
    return ids.size
      ? familyMembers.value.filter((character) => ids.has(character.id))
      : familyMembers.value
  }
  return familyMembers.value.filter((character) =>
    character.name?.includes(query),
  )
})

const storyScrollRef = ref(null)
const memberScrollRef = ref(null)
const resetPanelScroll = () => {
  nextTick(() => {
    if (storyScrollRef.value) storyScrollRef.value.scrollTop = 0
    if (memberScrollRef.value) memberScrollRef.value.scrollTop = 0
  })
}
onMounted(resetPanelScroll)
watch(
  [searchQuery, () => store.stories.length, () => filteredCharacters.value.length],
  resetPanelScroll,
)
</script>

<template>
  <div class="dashboard">
    <section class="hero">
      <el-button link class="hero-edit" @click="openFamilyEdit">编辑</el-button>
      <p class="hero-eyebrow">{{ store.siteConfig.map }} · 家族档案</p>
      <h1 class="hero-title">{{ heroTitle }}</h1>
      <div class="hero-actions">
        <el-tag class="hero-badge" round effect="plain">
          {{ generationLabel }}
        </el-tag>
      </div>
    </section>

    <el-row :gutter="20" class="stats-row">
      <el-col v-for="stat in stats" :key="stat.label" :xs="12" :sm="12" :md="8">
        <el-card class="stat-card" shadow="never">
          <div class="stat-label">{{ stat.label }}</div>
          <div class="stat-value" :style="{ color: stat.color }">
            {{ stat.value }}
          </div>
        </el-card>
      </el-col>
    </el-row>

    <div class="content-search">
      <el-input
        v-model="searchQuery"
        clearable
        class="search-input"
        placeholder="搜索第X代或家族成员，如：第二代、艾琳"
      />
      <span class="search-tip">
        {{
          normalizedQuery
            ? '故事与成员已同步筛选'
            : '可搜索「第二代」或成员姓名'
        }}
      </span>
    </div>

    <el-row :gutter="20" class="content-row">
      <el-col :xs="24" :lg="16">
        <el-card class="panel story-panel" shadow="never">
          <template #header>
            <div class="panel-header panel-header--split">
              <span class="panel-title">
                <span class="panel-mark" />
                最新家族动态
                <span class="panel-hint">右键故事可在下方插入</span>
              </span>
              <div class="panel-actions">
                <el-button size="small" plain round @click="openStoryForm()">
                  新增节点
                </el-button>
                <el-button
                  size="small"
                  plain
                  round
                  @click="deleteMode = !deleteMode"
                >
                  {{ deleteMode ? '取消删除' : '删除节点' }}
                </el-button>
              </div>
            </div>
          </template>

          <div ref="storyScrollRef" class="panel-scroll story-scroll">
            <el-timeline v-if="filteredStories.length" class="story-timeline">
              <el-timeline-item
                v-for="story in filteredStories"
                :key="story.id"
                :timestamp="story.timeLabel"
                placement="top"
                color="var(--sa-accent-gradient-start)"
              >
                <div
                  class="story-body"
                  @contextmenu.prevent.stop="openStoryForm(null, story)"
                >
                  <div class="story-actions">
                    <el-button
                      v-if="!deleteMode"
                      link
                      size="small"
                      class="story-edit"
                      @click="openStoryForm(story)"
                    >
                      编辑
                    </el-button>
                    <el-button
                      v-else
                      link
                      size="small"
                      class="story-delete"
                      @click="removeStory(story)"
                    >
                      删除
                    </el-button>
                  </div>
                  <h3 v-if="story.title" class="story-title">
                    {{ story.title }}
                  </h3>
                  <StoryContent class="story-content" :content="story.content" />
                  <p
                    v-if="story.houseName || story.houseAddress"
                    class="story-house"
                  >
                    <span class="story-house-label">迁居至</span>
                    <span class="story-house-name">
                      {{ story.houseName || story.houseAddress }}
                    </span>
                    <span
                      v-if="story.houseName && story.houseAddress"
                      class="story-house-address"
                    >
                      · {{ story.houseAddress }}
                    </span>
                  </p>
                  <div v-if="story.tags?.length" class="story-tags">
                    <el-tag
                      v-for="tag in story.tags"
                      :key="tag"
                      size="small"
                      effect="plain"
                      round
                    >
                      {{ tag }}
                    </el-tag>
                  </div>
                  <div v-if="storyMembers(story).length" class="story-members">
                    <span class="story-members-label">相关成员</span>
                    <el-tag
                      v-for="member in storyMembers(story)"
                      :key="member.id"
                      size="small"
                      effect="plain"
                      round
                      class="story-member"
                      @click.stop="openCharacter(member.id)"
                    >
                      {{ member.name }}
                    </el-tag>
                  </div>
                </div>
              </el-timeline-item>
            </el-timeline>
            <el-empty
              v-else
              :description="
                normalizedQuery ? '没有匹配的故事节点' : '还没有故事记录'
              "
              :image-size="80"
            />
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card class="panel member-panel" shadow="never">
          <template #header>
            <div class="panel-header">
              <span class="panel-mark" />
              家族成员
              <span class="member-count">{{ filteredCharacters.length }}</span>
            </div>
          </template>

          <div ref="memberScrollRef" class="panel-scroll member-scroll">
            <ul v-if="filteredCharacters.length" class="member-list">
              <li
                v-for="(character, index) in filteredCharacters"
                :key="character.id"
                class="member-item"
                role="link"
                tabindex="0"
                @click="openCharacter(character.id)"
                @keydown.enter="openCharacter(character.id)"
              >
                <el-avatar
                  :size="40"
                  class="member-avatar"
                  :class="{
                    'is-deceased': character.deceased,
                    'is-family-head': headGenerationsOf(character).length,
                  }"
                  :src="getProfilePhoto(character)"
                  :style="avatarStyle(index)"
                >
                  {{ character.name?.[0] }}
                </el-avatar>
                <div class="member-info">
                  <span class="member-name">{{ character.name }}</span>
                  <div class="member-tags">
                    <el-tag
                      size="small"
                      effect="plain"
                      round
                      class="member-stage"
                    >
                      {{ stageLabel(character) }}
                    </el-tag>
                    <el-tag
                      v-if="character.deceased"
                      size="small"
                      effect="plain"
                      round
                      class="member-deceased"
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
              </li>
            </ul>
            <el-empty
              v-else
              :description="
                normalizedQuery ? '没有匹配的成员' : '还没有家庭成员'
              "
              :image-size="80"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog
      v-model="showFamilyEdit"
      title="编辑家族信息"
      width="420px"
      align-center
      :close-on-click-modal="false"
    >
      <el-form label-position="top">
        <el-form-item label="家族名称">
          <el-input
            v-model="familyDraft.familyName"
            placeholder="如：莫里家族"
            maxlength="20"
          />
        </el-form-item>
        <el-form-item label="所在地图">
          <el-input
            v-model="familyDraft.map"
            placeholder="如：日落溪谷"
            maxlength="20"
          />
        </el-form-item>
        <el-form-item label="历代家主">
          <div class="head-list">
            <div
              v-for="(head, index) in familyDraft.generationHeads"
              :key="index"
              class="head-row"
            >
              <el-input-number
                v-model="head.generation"
                :min="1"
                :max="99"
                controls-position="right"
                class="head-generation"
              />
              <el-autocomplete
                v-model="head.name"
                :fetch-suggestions="fetchHeadSuggestions"
                placeholder="输入成员姓名匹配"
                clearable
                :trigger-on-focus="true"
                class="head-name"
              />
              <el-button
                circle
                size="small"
                type="danger"
                plain
                title="删除这一代"
                @click="removeGenerationHead(index)"
              >
                －
              </el-button>
            </div>
            <el-button size="small" plain round @click="addGenerationHead">
              添加一代家主
            </el-button>
          </div>
        </el-form-item>
        <el-form-item label="当前代数">
          <el-input-number
            v-model="familyDraft.generation"
            :min="1"
            :max="99"
            controls-position="right"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button round @click="showFamilyEdit = false">取消</el-button>
        <el-button
          type="primary"
          round
          :disabled="
            !familyDraft.familyName.trim() || !familyDraft.map.trim()
          "
          @click="saveFamilyInfo"
        >
          保存
        </el-button>
      </template>
    </el-dialog>

    <StoryForm
      v-model="showStoryForm"
      :story="editingStory"
      :default-generation="storyFormGeneration"
      @submit="saveStory"
    />
  </div>
</template>

<style>
body {
  background: #f5f7fa;
}
</style>

<style scoped>
.dashboard {
  max-width: 1160px;
  margin: 0 auto;
  padding-bottom: 16px;
}

.hero {
  position: relative;
  overflow: hidden;
  padding: 52px 24px 44px;
  margin-bottom: 24px;
  text-align: center;
  border: 1px solid var(--sa-hero-border);
  border-radius: 20px;
  background:
    radial-gradient(circle at 12% 18%, var(--sa-hero-glow-1), transparent 46%),
    radial-gradient(circle at 88% 8%, var(--sa-hero-glow-2), transparent 42%),
    linear-gradient(135deg, var(--sa-hero-bg-start) 0%, var(--sa-hero-bg-end) 100%);
  box-shadow: 0 10px 30px var(--sa-hero-shadow);
}

.hero-eyebrow {
  margin: 0 0 12px;
  font-size: 13px;
  letter-spacing: 0.24em;
  color: var(--sa-accent-muted);
}

.hero-title {
  margin: 0 0 18px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: clamp(30px, 4.5vw, 48px);
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--sa-heading);
}

.hero-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.hero-badge {
  padding: 0 16px;
  background: rgba(255, 255, 255, 0.8);
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
}

.hero-edit {
  position: absolute;
  top: 18px;
  right: 22px;
  padding: 4px 12px;
  border: 1px solid var(--sa-accent-border-soft);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  --el-button-text-color: var(--sa-accent);
  --el-button-hover-link-text-color: var(--sa-accent-strong);
  --el-button-active-text-color: var(--sa-accent-strong);
  font-size: 13px;
  font-weight: 400;
}

.hero-edit:hover {
  border-color: var(--sa-accent-border-hover);
  background: #fff;
}

.stats-row {
  margin-bottom: 4px;
}

.stats-row .el-col {
  margin-bottom: 20px;
}

.stat-card {
  height: 100%;
  border: 1px solid #eef0f4;
  border-radius: 16px;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 26px rgba(31, 45, 61, 0.1);
}

.stat-label {
  font-size: 14px;
  color: #8a94a6;
}

.stat-value {
  margin-top: 10px;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.content-search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.search-input {
  width: 360px;
  max-width: 100%;
}

.search-tip {
  font-size: 12px;
  color: #a8b0bd;
}

.content-row .el-col {
  margin-bottom: 20px;
}

.panel-scroll {
  height: 650px;
  overflow-y: auto;
  padding-right: 6px;
  scrollbar-width: thin;
  scrollbar-color: #d7dde7 transparent;
}

.panel-scroll::-webkit-scrollbar {
  width: 6px;
}

.panel-scroll::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: #d7dde7;
}

.panel-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.panel {
  height: 100%;
  border: 1px solid #eef0f4;
  border-radius: 16px;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  color: #3a4658;
}

.panel-header--split {
  justify-content: space-between;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.panel-actions {
  display: flex;
  gap: 8px;
}

.panel-hint {
  font-size: 11px;
  font-weight: 400;
  color: var(--sa-accent-muted);
}

.story-title {
  margin: 0 0 6px;
  padding-right: 40px;
  font-size: 15px;
  font-weight: 600;
  color: #3a4658;
}

.story-actions {
  position: absolute;
  top: 10px;
  right: 10px;
}

.story-edit {
  --el-button-text-color: var(--sa-accent);
  --el-button-hover-link-text-color: var(--sa-accent-strong);
  --el-button-active-text-color: var(--sa-accent-strong);
}

.story-delete {
  --el-button-text-color: #c45656;
  --el-button-hover-link-text-color: #a83c3c;
  --el-button-active-text-color: #a83c3c;
}

.panel-mark {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--sa-accent-gradient-start), var(--sa-accent-gradient-end));
}

.story-timeline {
  padding-top: 4px;
}

.story-body {
  position: relative;
  padding: 14px 16px;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fafbfd;
}

.story-content {
  margin: 0;
  padding-right: 40px;
  line-height: 1.75;
  color: #5b6577;
}

.story-house {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin: 10px 0 0;
  font-size: 13px;
  color: #8a94a6;
}

.story-house-label {
  font-size: 12px;
  color: #8a94a6;
}

.story-house-name {
  font-weight: 600;
  color: #6b7d92;
}

.story-house-address {
  color: #a8b0bd;
}

.story-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.story-members {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.story-members-label {
  font-size: 12px;
  color: #8a94a6;
}

.story-member {
  cursor: pointer;
  --el-tag-text-color: #6b7d92;
  --el-tag-border-color: #d9e0e9;
  background: #f7f9fc;
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 62px;
  padding: 4px 10px;
  overflow: hidden;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fafbfd;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.member-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  color: #a8b0bd;
}

.member-item:hover,
.member-item:focus-visible {
  background: #fff;
  border-color: var(--sa-accent-border);
  transform: translateX(2px);
  outline: none;
}

.member-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  overflow: hidden;
}

.member-name {
  font-weight: 600;
  color: #3a4658;
}

.member-tags {
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  max-width: 100%;
  margin-top: 4px;
  overflow: hidden;
}

.member-head {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.member-deceased {
  --el-tag-text-color: #8a94a6;
  --el-tag-border-color: #d7dce4;
  background: #f4f6f9;
}

.member-avatar.is-family-head {
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 4px var(--sa-accent),
    0 0 0 6px var(--sa-accent-ring);
}

.member-avatar.is-deceased {
  filter: grayscale(1);
  opacity: 0.72;
}

.head-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}

.head-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.head-generation {
  flex: none;
  width: 118px;
}

.head-name {
  flex: 1;
  min-width: 0;
}
</style>
