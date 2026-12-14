<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import CharacterForm from '../components/CharacterForm.vue'
import PhotoCropper from '../components/PhotoCropper.vue'
import StoryContent from '../components/StoryContent.vue'
import { useFamilyStore } from '../stores/familyStore'
import {
  deleteCharacter,
  renameHeadReferences,
} from '../utils/familyActions'
import { getGenerationHeads } from '../utils/familyHeads'
import { areSiblings, getParentIds, getRelationLabel } from '../utils/relations'
import { toChineseNumber } from '../utils/chineseNumber'
import {
  BIRTH_TAG,
  getBirthTimes,
} from '../utils/storyContent'
import { getOrderedStories } from '../utils/storySequence'
import { getProfilePhoto } from '../utils/profilePhoto'
import { LIFETIME_WISH_NOTES } from '../utils/profileOptions'
import { CAREERS_DATA } from '../data/careers'

const route = useRoute()
const router = useRouter()
const store = useFamilyStore()

const showEdit = ref(false)

const handleSave = (updated) => {
  const index = store.characters.findIndex((item) => item.id === updated.id)
  if (index === -1) return
  const previous = store.characters[index]
  if (previous.name !== updated.name) {
    renameHeadReferences(store, previous.name, updated.name)
  }
  store.characters.splice(index, 1, updated)
}

const character = computed(() =>
  store.characters.find((item) => item.id === route.params.id),
)

const genderLabels = { male: '男', female: '女' }
const genderLabel = computed(
  () =>
    genderLabels[character.value?.gender] ??
    (character.value?.gender || '未记录'),
)

const favorites = computed(() => [
  { label: '喜好颜色', value: character.value?.favorites?.color || '未记录' },
  { label: '喜好食物', value: character.value?.favorites?.food || '未记录' },
  { label: '喜好音乐', value: character.value?.favorites?.music || '未记录' },
])

const careerInfo = computed(() => {
  const person = character.value
  if (!person) return null
  const category = String(person.category ?? '').trim()
  const branch = String(person.branch || 'default')
  const level = Number(person.level)
  const storedTitle = String(person.title ?? '').trim()
  const autoTitle =
    CAREERS_DATA[category]?.branches?.[branch]?.levels?.[level] ?? ''
  const title = storedTitle || autoTitle
  if (!category && !title) return null
  const branchLabel = category && branch !== 'default' ? branch : ''
  const levelLabel =
    category && Number.isFinite(level) && level > 0 ? `第${level}级` : ''
  return {
    title: title || '未记录头衔',
    meta: [category, branchLabel, levelLabel].filter(Boolean).join(' · '),
    retired: Boolean(person.isRetired),
  }
})

const rankValue = (person) => {
  const rank = Number(person?.birthRank)
  return Number.isFinite(rank) && rank > 0 ? rank : Number.POSITIVE_INFINITY
}

const byRank = (a, b) =>
  rankValue(a) - rankValue(b) ||
  store.characters.findIndex((item) => item.id === a.id) -
    store.characters.findIndex((item) => item.id === b.id)

const birthTimes = computed(() => getBirthTimes(store.stories ?? []))

const byAge = (a, b) => {
  const timeA = birthTimes.value.get(a.id)
  const timeB = birthTimes.value.get(b.id)
  if (timeA != null && timeB != null && timeA !== timeB) return timeA - timeB
  return byRank(a, b)
}

const relativeGroups = computed(() => {
  const current = character.value
  if (!current) return []

  const grandparents = []
  const parents = []
  const children = []
  const siblings = []
  const parentIds = getParentIds(current)
  const grandparentIds = new Set(
    parentIds.flatMap((id) => {
      const parent = store.characters.find((item) => item.id === id)
      return parent ? getParentIds(parent) : []
    }),
  )
  const edges = Array.isArray(store.relationships) ? store.relationships : []

  for (const other of store.characters) {
    if (other.id === current.id) continue
    if (parentIds.includes(other.id)) parents.push(other)
    else if (grandparentIds.has(other.id)) grandparents.push(other)
    else if (getParentIds(other).includes(current.id)) children.push(other)
    else if (areSiblings(current, other, edges)) siblings.push(other)
  }

  const knownIds = new Set(
    [...grandparents, ...parents, ...children, ...siblings].map(
      (item) => item.id,
    ),
  )
  const otherRelations = []

  // Include derived relatives too, so in-laws and uncles/aunts show up.
  for (const other of store.characters) {
    if (other.id === current.id || knownIds.has(other.id)) continue
    const label = getRelationLabel(
      store.characters,
      current.id,
      other.id,
      edges,
      birthTimes.value,
    )
    if (!label) continue
    knownIds.add(other.id)
    otherRelations.push(other)
  }

  return [
    { label: '祖辈', items: grandparents.slice().sort(byAge) },
    { label: '父母', items: parents },
    { label: '子女', items: children.slice().sort(byAge) },
    { label: '兄弟姐妹', items: siblings.slice().sort(byAge) },
    { label: '其他关系', items: otherRelations },
  ].filter((group) => group.items.length)
})

const relationName = (relative) =>
  getRelationLabel(
    store.characters,
    character.value?.id,
    relative.id,
    store.relationships,
    birthTimes.value,
  ) || '亲属'

const lifetimeWish = computed(
  () => character.value?.lifetimeWish || '尚未设定终生期望',
)

const wishCompleted = computed(() => !!character.value?.wishCompleted)

const wishNote = computed(
  () =>
    character.value?.wishNote ||
    LIFETIME_WISH_NOTES[character.value?.lifetimeWish] ||
    '',
)

const generationCn = computed(() =>
  toChineseNumber(store.siteConfig.generation ?? 1),
)

const headGenerations = computed(() => {
  const name = character.value?.name
  if (!name) return []
  return getGenerationHeads(store.siteConfig)
    .filter((head) => head.name === name)
    .map((head) => head.generation)
})

const isDeceased = computed(() => !!character.value?.deceased)

const activeTab = ref('basic')
watch(
  () => route.params.id,
  () => {
    activeTab.value = 'basic'
  },
)

const characterStories = computed(() => {
  const id = character.value?.id
  if (!id) return []
  return store.stories.filter((story) =>
    (story.characterIds ?? []).includes(id),
  )
})

const storyOrder = computed(
  () =>
    new Map(
      getOrderedStories(store.stories).map((story, index) => [story.id, index]),
    ),
)

const sortedCharacterStories = computed(() =>
  characterStories.value
    .slice()
    .sort(
      (a, b) =>
        (storyOrder.value.get(b.id) ?? -1) -
        (storyOrder.value.get(a.id) ?? -1),
    ),
)

const storyCharacters = (story) => {
  const ids = Array.isArray(story?.characterIds) ? story.characterIds : []
  return ids
    .map((id) => store.characters.find((person) => person.id === id))
    .filter(Boolean)
}

const profilePhoto = computed(() => getProfilePhoto(character.value))

const avatarCropVisible = ref(false)
const avatarCropSrc = ref('')

const handleAvatarPick = (uploadFile) => {
  const file = uploadFile?.raw
  if (!file || !file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    avatarCropSrc.value = String(reader.result ?? '')
    avatarCropVisible.value = true
  }
  reader.readAsDataURL(file)
}

const applyAvatarCrop = (dataUrl) => {
  if (!character.value || !dataUrl) return
  character.value.avatar = dataUrl
  ElMessage.success('头像已保存')
}

const removeAvatar = () => {
  if (!character.value) return
  character.value.avatar = ''
}

const appearanceStages = [
  { key: 'child', label: '儿童时期' },
  { key: 'teen', label: '青年时期' },
  { key: 'adult', label: '成年时期' },
]

const cropVisible = ref(false)
const cropSrc = ref('')
const cropKey = ref(null)
const cropTitle = computed(
  () =>
    `裁剪${
      appearanceStages.find((stage) => stage.key === cropKey.value)?.label ?? ''
    }照片（3:4）`,
)

const handleAppearancePick = (uploadFile, stage) => {
  const file = uploadFile.raw
  if (!file || !file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    cropSrc.value = String(reader.result ?? '')
    cropKey.value = stage.key
    cropVisible.value = true
  }
  reader.readAsDataURL(file)
}

const applyAppearanceCrop = (dataUrl) => {
  if (!character.value || !cropKey.value || !dataUrl) return
  character.value.photos = {
    ...(character.value.photos ?? {}),
    [cropKey.value]: dataUrl,
  }
  ElMessage.success('照片已保存')
}

const removeAppearance = (stage) => {
  if (!character.value?.photos?.[stage.key]) return
  const photos = { ...character.value.photos }
  delete photos[stage.key]
  character.value.photos = photos
}

const removeCharacter = async () => {
  const current = character.value
  if (!current) return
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
  ElMessage.success('人物已删除')
  router.push('/family-tree')
}

const goBack = () => router.push('/family-tree')
</script>

<template>
  <div v-if="character" class="character-page">
    <el-row :gutter="20" align="top">
      <el-col :xs="24" :md="8">
        <el-card class="profile-card" shadow="never">
          <div class="photo-frame" :class="{ 'is-deceased': isDeceased }">
            <img
              v-if="profilePhoto"
              :src="profilePhoto"
              :alt="`${character.name}的头像`"
            />
            <div v-else class="photo-placeholder">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z"
                />
              </svg>
              <span>暂无照片</span>
            </div>
          </div>

          <div class="avatar-actions">
            <el-upload
              :auto-upload="false"
              :show-file-list="false"
              accept="image/*"
              :on-change="handleAvatarPick"
            >
              <el-button size="small" round>
                {{ character.avatar ? '更换头像' : '设置头像' }}
              </el-button>
            </el-upload>
            <el-button
              v-if="character.avatar"
              size="small"
              round
              @click="removeAvatar"
            >
              移除头像
            </el-button>
          </div>
          <p class="avatar-hint">
            头像单独保存并裁剪为 1:1，不会影响右侧「样貌变化」中的阶段照片。
          </p>

          <h1 class="character-name">{{ character.name }}</h1>
          <div class="role-tags">
            <el-tag round effect="plain" class="stage-tag">
              {{ character.ageStage || '未知阶段' }}
            </el-tag>
            <el-tag v-if="isDeceased" round effect="plain" class="deceased-tag">
              已故
            </el-tag>
            <el-tag
              v-for="generation in headGenerations"
              :key="generation"
              round
              effect="plain"
              class="head-tag"
            >
              第{{ toChineseNumber(generation) }}代 家主
            </el-tag>
          </div>

          <div class="basic-info">
            <div class="info-row">
              <span class="info-label">性别</span>
              <span class="info-value">{{ genderLabel }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">星座</span>
              <span class="info-value">{{ character.zodiac || '未记录' }}</span>
            </div>
            <div v-if="character.degree" class="info-row">
              <span class="info-label">大学学位</span>
              <span class="info-value">{{ character.degree }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">生命阶段</span>
              <span class="info-value">{{ character.ageStage || '未记录' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">生命状态</span>
              <span class="info-value" :class="{ deceased: isDeceased }">
                {{ isDeceased ? '已故' : '在世' }}
              </span>
            </div>
            <div v-if="character.birthRank" class="info-row">
              <span class="info-label">排行</span>
              <span class="info-value">
                第{{ toChineseNumber(character.birthRank) }}子
              </span>
            </div>
          </div>

          <div class="profile-actions">
            <el-button
              class="edit-button"
              type="primary"
              plain
              round
              @click="showEdit = true"
            >
              编辑资料
            </el-button>
            <el-button
              class="delete-button"
              type="danger"
              plain
              round
              @click="removeCharacter"
            >
              删除人物
            </el-button>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :md="16">
        <div class="detail-tabs">
          <button
            type="button"
            class="detail-tab"
            :class="{ active: activeTab === 'basic' }"
            @click="activeTab = 'basic'"
          >
            基本信息
          </button>
          <button
            type="button"
            class="detail-tab"
            :class="{ active: activeTab === 'log' }"
            @click="activeTab = 'log'"
          >
            人物日志
            <span v-if="characterStories.length" class="tab-count">
              {{ characterStories.length }}
            </span>
          </button>
        </div>

        <div v-if="activeTab === 'basic'" class="side-column">
          <el-card class="panel" shadow="never">
            <template #header>
              <div class="panel-header">
                <span class="panel-mark" />
                职业
              </div>
            </template>

            <div v-if="careerInfo" class="career-summary">
              <div class="career-main">
                <span class="career-title">{{ careerInfo.title }}</span>
                <span v-if="careerInfo.meta" class="career-meta">
                  {{ careerInfo.meta }}
                </span>
              </div>
              <el-tag
                effect="plain"
                round
                class="career-status"
                :class="careerInfo.retired ? 'retired' : 'active'"
              >
                {{ careerInfo.retired ? '退休/失业' : '在职' }}
              </el-tag>
            </div>
            <p v-else class="muted">尚未记录职业</p>
          </el-card>

          <el-card class="panel" shadow="never">
            <template #header>
              <div class="panel-header">
                <span class="panel-mark" />
                偏好与期望
              </div>
            </template>

            <div class="favorite-grid">
              <div
                v-for="item in favorites"
                :key="item.label"
                class="favorite-item"
              >
                <span class="favorite-label">{{ item.label }}</span>
                <span class="favorite-value">{{ item.value }}</span>
              </div>
            </div>

            <div class="wish-row" :class="{ completed: wishCompleted }">
              <div class="wish-main">
                <span class="wish-label">终生期望</span>
                <span
                  class="wish-text"
                  :class="{ completed: wishCompleted }"
                >
                  {{ lifetimeWish }}
                </span>
                <div v-if="wishNote" class="wish-note">
                  <span class="wish-note-label">备注：</span>
                  <span class="wish-note-text">{{ wishNote }}</span>
                </div>
              </div>
              <el-tag
                v-if="wishCompleted"
                effect="plain"
                round
                class="wish-tag completed"
              >
                已完成
              </el-tag>
              <el-tag v-else effect="plain" round class="wish-tag pending">
                未完成
              </el-tag>
            </div>
          </el-card>

          <el-card class="panel" shadow="never">
            <template #header>
              <div class="panel-header">
                <span class="panel-mark" />
                人物关系
              </div>
            </template>

            <div v-if="relativeGroups.length" class="relation-groups">
              <div
                v-for="group in relativeGroups"
                :key="group.label"
                class="relation-group"
              >
                <span class="relation-label">{{ group.label }}</span>
                <div class="relation-tags">
                  <el-tag
                    v-for="relative in group.items"
                    :key="relative.id"
                    effect="plain"
                    round
                    class="relation-tag"
                    @click="router.push(`/character/${relative.id}`)"
                  >
                    {{ relationName(relative) }} · {{ relative.name }}
                  </el-tag>
                </div>
              </div>
            </div>
            <p v-else class="muted">暂无关系记录</p>
          </el-card>

          <el-card class="panel" shadow="never">
            <template #header>
              <div class="panel-header">
                <span class="panel-mark" />
                特征与终生奖励
              </div>
            </template>

            <div class="section">
              <p class="section-caption">特征</p>
              <div v-if="character.traits?.length" class="tag-wrap">
                <el-tag
                  v-for="trait in character.traits"
                  :key="trait"
                  effect="plain"
                  round
                  class="trait-tag"
                >
                  {{ trait }}
                </el-tag>
              </div>
              <p v-else class="muted">暂无特征记录</p>
            </div>

            <el-divider class="divider" />

            <div class="section">
              <p class="section-caption">社交特征</p>
              <div v-if="character.socialTraits?.length" class="tag-wrap">
                <el-tag
                  v-for="trait in character.socialTraits"
                  :key="trait"
                  effect="plain"
                  round
                  class="trait-tag social-tag"
                >
                  {{ trait }}
                </el-tag>
              </div>
              <p v-else class="muted">暂无社交特征记录</p>
            </div>

            <el-divider class="divider" />

            <div class="section">
              <p class="section-caption">学术特征</p>
              <div v-if="character.academicTraits?.length" class="tag-wrap">
                <el-tag
                  v-for="trait in character.academicTraits"
                  :key="trait"
                  effect="plain"
                  round
                  class="trait-tag academic-tag"
                >
                  {{ trait }}
                </el-tag>
              </div>
              <p v-else class="muted">暂无学术特征记录</p>
            </div>

            <el-divider class="divider" />

            <div class="section">
              <p class="section-caption">终生奖励</p>
              <div v-if="character.lifetimeRewards?.length" class="tag-wrap">
                <el-tag
                  v-for="reward in character.lifetimeRewards"
                  :key="reward"
                  effect="plain"
                  round
                  class="reward-tag"
                >
                  {{ reward }}
                </el-tag>
              </div>
              <p v-else class="muted">尚未获得终生奖励</p>
            </div>
          </el-card>

          <el-card class="panel appearance-panel" shadow="never">
            <template #header>
              <div class="panel-header">
                <span class="panel-mark" />
                样貌变化
              </div>
            </template>

            <div class="appearance-grid">
              <div
                v-for="stage in appearanceStages"
                :key="stage.key"
                class="appearance-item"
              >
                <span class="appearance-label">{{ stage.label }}</span>
                <div class="appearance-frame">
                  <img
                    v-if="character.photos?.[stage.key]"
                    :src="character.photos[stage.key]"
                    :alt="`${character.name}${stage.label}照片`"
                  />
                  <div v-else class="appearance-empty">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M4 5h3l1.5-2h7L17 5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm8 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"
                      />
                    </svg>
                    <span>暂无照片</span>
                  </div>
                </div>
                <div class="appearance-actions">
                  <el-upload
                    :auto-upload="false"
                    :show-file-list="false"
                    accept="image/*"
                    :on-change="(file) => handleAppearancePick(file, stage)"
                  >
                    <el-button size="small" round>
                      {{ character.photos?.[stage.key] ? '更换' : '上传' }}
                    </el-button>
                  </el-upload>
                  <el-button
                    v-if="character.photos?.[stage.key]"
                    size="small"
                    round
                    @click="removeAppearance(stage)"
                  >
                    移除
                  </el-button>
                </div>
              </div>
            </div>
            <p class="appearance-hint">
              仅保存 3:4 照片，上传后可手动裁剪多余部分。
            </p>
          </el-card>
        </div>

        <el-card v-else class="panel log-panel" shadow="never">
          <template #header>
            <div class="panel-header">
              <span class="panel-mark" />
              人物日志
              <span v-if="characterStories.length" class="log-count">
                共 {{ characterStories.length }} 条 ·
                按时间从新到旧
              </span>
            </div>
          </template>

          <div
            v-if="sortedCharacterStories.length"
            class="log-list"
            :class="{ 'is-scrollable': sortedCharacterStories.length > 10 }"
          >
            <article
              v-for="story in sortedCharacterStories"
              :key="story.id"
              class="log-item"
            >
              <div class="log-head">
                <span class="log-time">{{ story.timeLabel }}</span>
                <span v-if="story.title" class="log-title">
                  {{ story.title }}
                </span>
                <el-tag
                  size="small"
                  effect="plain"
                  round
                  class="log-generation"
                >
                  第{{ toChineseNumber(story.generation) }}代
                </el-tag>
              </div>
              <StoryContent class="log-content" :content="story.content" />
              <div v-if="story.tags?.length" class="log-tags">
                <el-tag
                  v-for="tag in story.tags"
                  :key="tag"
                  size="small"
                  effect="plain"
                  round
                  :class="{ 'is-birth': tag === BIRTH_TAG }"
                >
                  {{ tag }}
                </el-tag>
              </div>
              <div
                v-if="storyCharacters(story).length"
                class="log-members"
              >
                <span class="log-members-label">相关人物</span>
                <el-tag
                  v-for="person in storyCharacters(story)"
                  :key="person.id"
                  size="small"
                  effect="plain"
                  round
                  class="log-member"
                  @click="router.push(`/character/${person.id}`)"
                >
                  {{ person.name }}
                </el-tag>
              </div>
            </article>
          </div>
          <el-empty v-else description="暂无相关故事节点" :image-size="80" />
        </el-card>
      </el-col>
    </el-row>

    <CharacterForm
      v-model="showEdit"
      :character="character"
      @submit="handleSave"
    />

    <PhotoCropper
      v-model="cropVisible"
      :src="cropSrc"
      :title="cropTitle"
      @confirm="applyAppearanceCrop"
    />

    <PhotoCropper
      v-model="avatarCropVisible"
      :src="avatarCropSrc"
      title="裁剪头像（1:1）"
      :aspect-ratio="1"
      :output-width="600"
      :output-height="600"
      @confirm="applyAvatarCrop"
    />
  </div>

  <el-result
    v-else
    icon="warning"
    title="查无此人"
    :sub-title="`未找到 ID 为“${route.params.id}”的家庭成员`"
    class="not-found"
  >
    <template #extra>
      <el-button type="primary" round @click="goBack">返回族谱</el-button>
    </template>
  </el-result>
</template>

<style scoped>
.character-page {
  max-width: 1160px;
  margin: 0 auto;
}

.character-page .el-col {
  margin-bottom: 20px;
}

.profile-card {
  height: 100%;
  text-align: center;
  border: 1px solid #eef0f4;
  border-radius: 18px;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
}

.photo-frame {
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 14px;
  background: #eef1f5;
}

.photo-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-frame.is-deceased img,
.photo-frame.is-deceased .photo-placeholder {
  filter: grayscale(1);
  opacity: 0.72;
}

.photo-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 100%;
  border: 1px dashed #d9dfe7;
  border-radius: 14px;
  background: linear-gradient(180deg, #f5f7fa, #e9edf2);
  color: #a8b0bd;
}

.photo-placeholder svg {
  width: 64px;
  height: 64px;
  fill: currentColor;
  opacity: 0.7;
}

.photo-placeholder span {
  font-size: 13px;
}

.avatar-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
}

.avatar-hint {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #a8b0bd;
}

.character-name {
  margin: 16px 0 10px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 26px;
  font-weight: 700;
  color: var(--sa-heading);
}

.role-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.stage-tag {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.head-tag {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.deceased-tag {
  --el-tag-text-color: #8a94a6;
  --el-tag-border-color: #d7dce4;
  background: #f4f6f9;
}

.basic-info {
  margin-top: 24px;
  border-top: 1px solid #f0f2f5;
  text-align: left;
}

.info-row {
  display: flex;
  justify-content: space-between;
  padding: 12px 6px;
  font-size: 14px;
  border-bottom: 1px dashed #f0f2f5;
}

.info-row:last-child {
  border-bottom: none;
}

.info-label {
  color: #8a94a6;
}

.info-value {
  font-weight: 600;
  color: #3a4658;
}

.info-value.deceased {
  color: #8a94a6;
}

.profile-actions {
  display: flex;
  gap: 10px;
  margin-top: 22px;
}

.edit-button {
  flex: 1;
  margin-top: 0;
}

.delete-button {
  flex: none;
}

.detail-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: 18px;
  border: 1px solid #eef0f4;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 4px 14px rgba(31, 45, 61, 0.05);
}

.detail-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 20px;
  border: none;
  border-radius: 999px;
  background: transparent;
  font-family: inherit;
  font-size: 14px;
  color: #8a94a6;
  cursor: pointer;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.detail-tab:hover {
  color: var(--sa-accent);
}

.detail-tab.active {
  background: linear-gradient(135deg, var(--sa-accent-tab-start), var(--sa-accent-tab-end));
  color: var(--sa-accent-deep);
  font-weight: 600;
}

.tab-count {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--sa-accent-ring);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  font-weight: 600;
}

.log-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  color: #a8b0bd;
}

.log-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.log-list.is-scrollable {
  max-height: 760px;
  padding-right: 8px;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.log-list.is-scrollable::-webkit-scrollbar {
  width: 8px;
}

.log-list.is-scrollable::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: #d8dee7;
}

.log-list.is-scrollable::-webkit-scrollbar-thumb:hover {
  background: #b9c2cf;
}

.log-item {
  padding: 14px 16px;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fafbfd;
}

.log-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.log-time {
  font-weight: 600;
  color: #3a4658;
}

.log-generation {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.log-title {
  font-weight: 600;
  color: var(--sa-accent-deep);
}

.log-content {
  margin: 10px 0 0;
}

.log-tags .is-birth {
  --el-tag-text-color: #5f9e7f;
  --el-tag-border-color: #b9d8c7;
  background: #f4faf6;
  font-weight: 600;
}

.log-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.log-members {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.log-members-label {
  font-size: 12px;
  color: #8a94a6;
}

.log-member {
  cursor: pointer;
  --el-tag-text-color: #6b7d92;
  --el-tag-border-color: #d9e0e9;
  background: #f7f9fc;
}

.log-member:hover {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
}

.side-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}

.panel {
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

.panel-mark {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--sa-accent-gradient-start), var(--sa-accent-gradient-end));
}

.favorite-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}

.favorite-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fafbfd;
}

.favorite-label {
  font-size: 13px;
  color: #8a94a6;
}

.favorite-value {
  font-weight: 600;
  color: #3a4658;
}

.career-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px;
  border: 1px solid var(--sa-accent-border-soft);
  border-radius: 12px;
  background: linear-gradient(
    135deg,
    var(--sa-hero-bg-start),
    var(--sa-accent-surface)
  );
}

.career-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.career-title {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 20px;
  font-weight: 700;
  color: var(--sa-heading);
  overflow-wrap: anywhere;
}

.career-meta {
  font-size: 13px;
  color: #8a94a6;
  overflow-wrap: anywhere;
}

.career-status {
  flex: none;
}

.career-status.active {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.career-status.retired {
  --el-tag-text-color: #8a94a6;
  --el-tag-border-color: #d7dce4;
  background: #f4f6f9;
}

.wish-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 16px;
  padding: 14px 16px;
  border: 1px solid #e8ecf1;
  border-radius: 12px;
  background: #fafbfd;
}

.wish-row.completed {
  border-color: var(--sa-accent-border);
  background: linear-gradient(
    135deg,
    var(--sa-hero-bg-start),
    var(--sa-accent-surface)
  );
}

.wish-tag.completed {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.wish-tag.pending {
  --el-tag-text-color: #8a94a6;
  --el-tag-border-color: #e2e7ee;
  background: #f5f7fa;
}

.wish-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.wish-label {
  font-size: 13px;
  color: var(--sa-accent-muted);
}

.wish-text {
  font-weight: 600;
  color: #8a94a6;
}

.wish-text.completed {
  color: var(--sa-accent);
}

.wish-note {
  display: flex;
  align-items: flex-start;
  font-size: 12px;
  line-height: 1.6;
  color: var(--sa-accent-muted);
}

.wish-note-label {
  flex: none;
}

.wish-note-text {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.relation-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.relation-group {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.relation-label {
  flex: none;
  width: 64px;
  padding-top: 4px;
  font-size: 13px;
  color: #8a94a6;
}

.relation-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.relation-tag {
  cursor: pointer;
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.relation-tag:hover {
  border-color: var(--sa-accent-border-hover);
  background: #fff;
}

.section-caption {
  margin: 0 0 10px;
  font-size: 13px;
  color: #8a94a6;
}

.tag-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.trait-tag {
  --el-tag-text-color: #5b6577;
  --el-tag-border-color: #dfe5ec;
  background: #fff;
}

.trait-tag.social-tag {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.trait-tag.academic-tag {
  --el-tag-text-color: var(--sa-accent-strong);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-hero-bg-start);
}

.reward-tag {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.appearance-panel {
  margin-top: auto;
}

.appearance-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 16px;
}

.appearance-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.appearance-label {
  font-size: 13px;
  font-weight: 600;
  color: #8a94a6;
}

.appearance-frame {
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: 12px;
  background: #eef1f5;
}

.appearance-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.appearance-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  border: 1px dashed #d9dfe7;
  border-radius: 12px;
  background: linear-gradient(180deg, #f5f7fa, #e9edf2);
  color: #a8b0bd;
}

.appearance-empty svg {
  width: 36px;
  height: 36px;
  fill: currentColor;
  opacity: 0.7;
}

.appearance-empty span {
  font-size: 12px;
}

.appearance-actions {
  display: flex;
  gap: 8px;
}

.appearance-hint {
  margin: 14px 0 0;
  font-size: 12px;
  color: #a8b0bd;
}

.muted {
  margin: 0;
  font-size: 14px;
  color: #a8b0bd;
}

.divider {
  margin: 18px 0;
}

.not-found {
  max-width: 640px;
  margin: 48px auto;
  padding: 24px;
  border: 1px solid #eef0f4;
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
}
</style>
