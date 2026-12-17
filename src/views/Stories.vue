<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import RecentSelect from '../components/RecentSelect.vue'
import StoryContent from '../components/StoryContent.vue'
import StoryForm from '../components/StoryForm.vue'
import { useFamilyStore } from '../stores/familyStore'
import { BIRTH_TAG, RENOVATION_TAG } from '../utils/storyContent'
import {
  assignStorySequence,
  getOrderedStories,
  normalizeStorySequence,
} from '../utils/storySequence'
import { toChineseNumber } from '../utils/chineseNumber'

const store = useFamilyStore()
const router = useRouter()

const orderedStories = computed(() => getOrderedStories(store.stories))
const sequenceMap = computed(
  () =>
    new Map(
      orderedStories.value.map((story, index) => [story.id, index + 1]),
    ),
)
const sequenceOf = (story) => sequenceMap.value.get(story.id) ?? 0

const openCharacter = (id) => {
  router.push(`/character/${id}`)
}

const openHouses = () => {
  router.push('/houses')
}

const storyQuery = ref('')
const normalizedQuery = computed(() => storyQuery.value.trim())

const storyMembers = (story) => {
  const ids = Array.isArray(story?.characterIds) ? story.characterIds : []
  return ids
    .map((id) => store.characters.find((character) => character.id === id))
    .filter(Boolean)
}

const visibleStories = computed(() => {
  const query = normalizedQuery.value
  if (!query) return orderedStories.value
  return orderedStories.value.filter((story) => {
    const texts = [
      story.title,
      story.timeLabel,
      story.houseName,
      story.houseAddress,
      story.renovationName,
      story.renovationAddress,
      String(story.content ?? '').replace(/<[^>]*>/g, ' '),
      ...(story.tags ?? []),
      ...storyMembers(story).map((member) => member.name),
    ]
    return texts.filter(Boolean).some((text) => String(text).includes(query))
  })
})

const storyCount = computed(() => visibleStories.value.length)

const groups = computed(() => {
  const byGeneration = new Map()
  for (const story of visibleStories.value) {
    const generation = Number(story.generation) || 1
    if (!byGeneration.has(generation)) byGeneration.set(generation, [])
    byGeneration.get(generation).push(story)
  }
  return [...byGeneration.entries()]
    .map(([generation, stories]) => ({
      generation,
      latest: Math.max(...stories.map(sequenceOf)),
      stories: stories
        .slice()
        .sort((a, b) => sequenceOf(b) - sequenceOf(a)),
    }))
    .sort((a, b) => b.latest - a.latest || b.generation - a.generation)
})

const showForm = ref(false)
const editingStory = ref(null)

const openCreate = () => {
  editingStory.value = null
  showForm.value = true
}

const openEdit = (story) => {
  editingStory.value = story
  showForm.value = true
}

const saveStory = (story) => {
  const index = store.stories.findIndex((item) => item.id === story.id)
  if (index === -1) store.stories.push(story)
  else store.stories.splice(index, 1, story)
  normalizeStorySequence(store.stories)
}

const removeStory = async (story) => {
  try {
    await ElMessageBox.confirm(
      `确定删除故事「${story.title || story.timeLabel}」吗？`,
      '删除故事',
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
  normalizeStorySequence(store.stories)
  ElMessage.success('故事已删除')
}

const showOrderForm = ref(false)
const orderDraft = reactive({
  storyId: '',
  targetId: '',
  position: 'below',
})

const storyLabel = (story) =>
  story?.title || story?.timeLabel || '未命名故事'

const orderOptions = computed(() =>
  orderedStories.value.map((story, index) => ({
    story,
    sequence: index + 1,
  })),
)

const orderTargetOptions = computed(() =>
  orderOptions.value.filter(
    (option) => option.story.id !== orderDraft.storyId,
  ),
)

const orderSourceSelectOptions = computed(() =>
  orderOptions.value.map((option) => ({
    value: option.story.id,
    label: `#${option.sequence} · ${storyLabel(option.story)}`,
  })),
)

const orderTargetSelectOptions = computed(() =>
  orderTargetOptions.value.map((option) => ({
    value: option.story.id,
    label: `#${option.sequence} · ${storyLabel(option.story)}`,
  })),
)

const canMoveStory = computed(
  () =>
    Boolean(orderDraft.storyId) &&
    Boolean(orderDraft.targetId) &&
    orderDraft.storyId !== orderDraft.targetId,
)

const openOrderForm = () => {
  const options = orderOptions.value
  orderDraft.storyId = options[0]?.story.id ?? ''
  orderDraft.targetId =
    options.find((option) => option.story.id !== orderDraft.storyId)?.story
      .id ?? ''
  orderDraft.position = 'below'
  showOrderForm.value = true
}

watch(
  () => orderDraft.storyId,
  (storyId) => {
    if (orderDraft.targetId === storyId) {
      orderDraft.targetId =
        orderOptions.value.find((option) => option.story.id !== storyId)?.story
          .id ?? ''
    }
  },
)

const moveStory = () => {
  if (!canMoveStory.value) return
  const ordered = getOrderedStories(store.stories).slice()
  const sourceIndex = ordered.findIndex(
    (story) => story.id === orderDraft.storyId,
  )
  if (sourceIndex === -1) return
  const movedStory = ordered[sourceIndex]
  ordered.splice(sourceIndex, 1)
  const targetIndex = ordered.findIndex(
    (story) => story.id === orderDraft.targetId,
  )
  if (targetIndex === -1) return

  const insertIndex =
    orderDraft.position === 'above' ? targetIndex : targetIndex + 1
  ordered.splice(insertIndex, 0, movedStory)
  assignStorySequence(ordered)
  showOrderForm.value = false
  ElMessage.success(`已将「${storyLabel(movedStory)}」移动到第 ${insertIndex + 1} 号`)
}

onMounted(() => {
  normalizeStorySequence(store.stories)
})
</script>

<template>
  <div class="stories-page">
    <header class="page-head">
      <div class="page-head-text">
        <h1 class="page-title">故事记录</h1>
        <p class="page-subtitle">
          按代数整理家族故事 · 序号 #1 为最早事件 
        </p>
      </div>
      <div class="head-actions">
        <span class="story-total">共 {{ storyCount }} 条</span>
        <el-button
          plain
          round
          :disabled="orderedStories.length < 2"
          @click="openOrderForm"
        >
          调整顺序
        </el-button>
        <el-button type="primary" plain round @click="openCreate">
          添加故事
        </el-button>
      </div>
    </header>

    <div class="story-search">
      <el-input
        v-model="storyQuery"
        clearable
        class="story-search-input"
        placeholder="搜索时间、标题、内容、标签或成员"
      />
      <span class="story-search-tip">
        {{
          normalizedQuery
            ? `找到 ${storyCount} 条`
            : '序号从早到晚编号，页面按最新在前展示'
        }}
      </span>
    </div>

    <el-empty
      v-if="!groups.length"
      :description="
        normalizedQuery
          ? '没有匹配的故事'
          : '还没有故事记录，点击「添加故事」开始书写'
      "
      :image-size="100"
    />

    <section
      v-for="group in groups"
      :key="group.generation"
      class="generation-group"
    >
      <h2 class="generation-title">
        <span class="generation-mark" />
        第{{ toChineseNumber(group.generation) }}代
        <span class="generation-count">{{ group.stories.length }} 条</span>
      </h2>

      <el-timeline class="story-timeline">
        <el-timeline-item
          v-for="story in group.stories"
          :key="story.id"
          :timestamp="story.timeLabel"
          placement="top"
          color="var(--sa-accent-gradient-start)"
        >
          <div class="story-body">
            <div class="story-actions">
              <el-button link size="small" @click="openEdit(story)">
                编辑
              </el-button>
              <el-button
                link
                size="small"
                class="story-delete"
                @click="removeStory(story)"
              >
                删除
              </el-button>
            </div>

            <div class="story-heading">
              <span
                class="story-seq"
                :title="`第 ${sequenceOf(story)} 号事件`"
              >
                #{{ sequenceOf(story) }}
              </span>
              <h3 v-if="story.title" class="story-title">
                {{ story.title }}
              </h3>
            </div>

            <StoryContent class="story-content" :content="story.content" />

            <p v-if="story.houseName || story.houseAddress" class="story-house">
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

            <p
              v-if="story.renovationName || story.renovationAddress"
              class="story-house"
            >
              <span class="story-house-label">装修后</span>
              <span
                class="story-house-name"
                :class="{ 'story-house-link': story.renovationHouseId }"
                :title="story.renovationHouseId ? '查看住址页面' : ''"
                @click="story.renovationHouseId && openHouses()"
              >
                {{ story.renovationName || story.renovationAddress }}
              </span>
              <span
                v-if="story.renovationName && story.renovationAddress"
                class="story-house-address"
              >
                · {{ story.renovationAddress }}
              </span>
            </p>

            <div v-if="story.tags?.length" class="story-tags">
              <el-tag
                v-for="tag in story.tags"
                :key="tag"
                size="small"
                effect="plain"
                round
                :class="{
                  'is-birth': tag === BIRTH_TAG,
                  'is-renovation': tag === RENOVATION_TAG,
                }"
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
    </section>

    <el-dialog
      v-model="showOrderForm"
      title="调整故事顺序"
      width="600px"
      align-center
      :close-on-click-modal="false"
    >
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="要移动的记录">
          <RecentSelect
            v-model="orderDraft.storyId"
            :options="orderSourceSelectOptions"
            recent-key="story-order"
            placeholder="选择要移动的故事，输入标题或序号可搜索"
          />
        </el-form-item>

        <el-form-item label="插入位置">
          <div class="order-position">
            <span>第</span>
            <RecentSelect
              v-model="orderDraft.targetId"
              :options="orderTargetSelectOptions"
              recent-key="story-order"
              placeholder="选择目标序号"
              style="width: 240px"
            />
            <span>号事件</span>
            <el-radio-group v-model="orderDraft.position">
              <el-radio-button value="above">上方</el-radio-button>
              <el-radio-button value="below">下方</el-radio-button>
            </el-radio-group>
          </div>
          <p class="order-hint">
            序号从早到晚编号，最早的事件为 #1。保存后会重新连续编号。
          </p>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button round @click="showOrderForm = false">取消</el-button>
        <el-button
          type="primary"
          round
          :disabled="!canMoveStory"
          @click="moveStory"
        >
          保存顺序
        </el-button>
      </template>
    </el-dialog>

    <StoryForm
      v-model="showForm"
      :story="editingStory"
      :default-generation="store.siteConfig.generation ?? 1"
      @submit="saveStory"
    />
  </div>
</template>

<style scoped>
.stories-page {
  max-width: 960px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 4px 20px;
  border-bottom: 1px solid var(--sa-hero-border);
  margin-bottom: 26px;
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
  letter-spacing: 0.08em;
  color: var(--sa-accent-muted);
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.story-total {
  font-size: 13px;
  color: #a8b0bd;
}

.story-search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: -4px 4px 22px;
}

.story-search-input {
  width: 380px;
  max-width: 100%;
}

.story-search-tip {
  font-size: 12px;
  color: #a8b0bd;
}

.generation-group {
  margin-bottom: 30px;
}

.generation-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 16px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 19px;
  color: var(--sa-accent-deep);
}

.generation-mark {
  width: 4px;
  height: 18px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--sa-accent-gradient-start), var(--sa-accent-gradient-end));
}

.generation-count {
  font-family: inherit;
  font-size: 12px;
  font-weight: 400;
  color: var(--sa-accent-muted);
}

.story-timeline {
  padding-left: 4px;
}

.story-body {
  position: relative;
  padding: 14px 16px;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.05);
}

.story-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  padding-right: 86px;
}

.story-seq {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: 38px;
  padding: 2px 8px;
  border: 1px solid var(--sa-accent-border);
  border-radius: 999px;
  background: var(--sa-accent-surface);
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 13px;
  font-weight: 700;
  line-height: 18px;
  color: var(--sa-accent);
}

.story-title {
  min-width: 0;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #3a4658;
}

.story-actions {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  gap: 2px;
}

.story-delete {
  --el-button-text-color: #c45656;
  --el-button-hover-link-text-color: #a83c3c;
  --el-button-active-text-color: #a83c3c;
}

.story-content {
  margin: 0;
  padding-right: 86px;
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

.story-house-link {
  cursor: pointer;
}

.story-house-link:hover {
  text-decoration: underline;
}

.story-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.story-tags :deep(.is-birth) {
  --el-tag-text-color: #5f9e7f;
  --el-tag-border-color: #b9d8c7;
  background: #f4faf6;
  font-weight: 600;
}

.story-tags :deep(.is-renovation) {
  --el-tag-text-color: #b07a45;
  --el-tag-border-color: #e6cbb0;
  background: #fdf7f0;
  font-weight: 600;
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

.order-position {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  font-size: 14px;
  color: #5b6577;
}

.order-hint {
  width: 100%;
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #a8b0bd;
}
</style>
