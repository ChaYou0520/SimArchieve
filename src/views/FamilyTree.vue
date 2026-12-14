<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import CharacterForm from '../components/CharacterForm.vue'
import RecentSelect from '../components/RecentSelect.vue'
import RelationshipForm from '../components/RelationshipForm.vue'
import { useFamilyStore } from '../stores/familyStore'
import {
  deleteCharacter,
  renameHeadReferences,
} from '../utils/familyActions'
import {
  ALL_FAMILY_KEY,
  buildFamilyTreeLayout,
  getFamilyBloodIds,
  getFamilyTreeCatalog,
} from '../utils/familyTreeLayout'
import { getGenerationHeads } from '../utils/familyHeads'
import {
  getParentIds,
  getPartnerIds,
  getRelationLabel,
  getSurname,
} from '../utils/relations'
import { getBirthTimes } from '../utils/storyContent'
import { toChineseNumber } from '../utils/chineseNumber'
import { getAvatarStyle, getProfilePhoto } from '../utils/profilePhoto'

const store = useFamilyStore()
const router = useRouter()

// 旧存档中没有 parentIds，为示例数据补上母子连线
if (
  store.characters.length &&
  !store.characters.some((character) => getParentIds(character).length)
) {
  const parent = store.characters.find((character) => character.id === 'char-1')
  const child = store.characters.find((character) => character.id === 'char-2')
  if (parent && child) {
    child.parentIds = [parent.id]
    child.parentId = parent.id
  }
}

const relationships = computed(() =>
  Array.isArray(store.relationships) ? store.relationships : [],
)
const birthTimes = computed(() => getBirthTimes(store.stories ?? []))
const manualOffsets = computed(() => store.treeOffsets ?? {})
const hasManualLayout = computed(
  () => Object.keys(manualOffsets.value).length > 0,
)
const dragOffsets = ref({})
const treeFocusId = ref(null)
const layout = computed(() =>
  buildFamilyTreeLayout(
    store.characters,
    relationships.value,
    {
      ...manualOffsets.value,
      ...dragOffsets.value,
    },
    store.siteConfig,
    treeFocusId.value,
    birthTimes.value,
  ),
)
const characterById = computed(
  () => new Map(store.characters.map((character) => [character.id, character])),
)
const focusedCharacter = computed(() => {
  const id = treeFocusId.value
  if (!id || id === ALL_FAMILY_KEY) return null
  return characterById.value.get(id) ?? null
})
const isFocused = computed(() => Boolean(focusedCharacter.value))
const isAllTree = computed(() => treeFocusId.value === ALL_FAMILY_KEY)
const mainBloodIds = computed(() =>
  getFamilyBloodIds(store.characters, relationships.value, store.siteConfig),
)
const familyCatalog = computed(() =>
  getFamilyTreeCatalog(store.characters, relationships.value, store.siteConfig),
)
const mainFamily = computed(
  () => familyCatalog.value.find((family) => family.isMain) ?? null,
)

const familyQuery = ref('')
const filteredFamilyCatalog = computed(() => {
  const keyword = familyQuery.value.trim()
  if (!keyword) return familyCatalog.value
  return familyCatalog.value.filter((family) => {
    if (family.label?.includes(keyword)) return true
    if (family.isAll) return false
    if (family.surname?.includes(keyword)) return true
    return store.characters.some(
      (person) =>
        getSurname(person) === family.surname &&
        person.name?.includes(keyword),
    )
  })
})
const mainSurname = computed(() => mainFamily.value?.surname ?? '')
const focusFamilyKey = computed(() => getSurname(focusedCharacter.value))
const isMainFamilyFocus = computed(
  () =>
    Boolean(focusedCharacter.value) &&
    focusFamilyKey.value === mainSurname.value,
)
const currentFamilyKey = computed(() => {
  if (isAllTree.value) return ALL_FAMILY_KEY
  if (!treeFocusId.value || isMainFamilyFocus.value) return '__main__'
  return focusFamilyKey.value
})
const currentFamilyLabel = computed(
  () =>
    familyCatalog.value.find((family) => family.key === currentFamilyKey.value)
      ?.label || '家族',
)
const familyKeyOfCharacter = (person) => getSurname(person)
const headOptions = computed(() => {
  const pool =
    !isFocused.value || isMainFamilyFocus.value
      ? mainBloodIds.value
      : new Set(
          store.characters
            .filter(
              (person) =>
                familyKeyOfCharacter(person) === currentFamilyKey.value,
            )
            .map((person) => person.id),
        )
  return store.characters
    .filter((person) => pool.has(person.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
})
const headSelectOptions = computed(() =>
  headOptions.value.map((person) => ({
    value: person.id,
    label: person.name,
  })),
)
const savedFamilyHeadId = computed(() => {
  const heads = store.siteConfig.familyHeads ?? {}
  const id = heads[currentFamilyKey.value]
  return headOptions.value.some((person) => person.id === id) ? id : ''
})
const isMainFamilyView = computed(
  () => !isAllTree.value && (!isFocused.value || isMainFamilyFocus.value),
)
const currentFamilyHeadId = computed(() => {
  if (isMainFamilyView.value) return ''
  return savedFamilyHeadId.value
})
const isCurrentFamilyHead = (card) => card.id === currentFamilyHeadId.value
const isFamilyHead = (card) =>
  (isMainFamilyView.value && headGenerationsOf(card).length > 0) ||
  isCurrentFamilyHead(card)
const familyHeadTitle = (card) =>
  isMainFamilyView.value
    ? headTitle(card)
    : `${currentFamilyLabel.value}家主`

const selectedId = ref(null)
const hoveredId = ref(null)
const cardMenu = ref(null)

const closeCardMenu = () => {
  cardMenu.value = null
}

const handleGlobalKeydown = (event) => {
  if (event.key === 'Escape') closeCardMenu()
}

const relationHint = (card) => {
  if (!selectedId.value || hoveredId.value !== card.id) return ''
  if (selectedId.value === card.id) return ''
  return (
    getRelationLabel(
      store.characters,
      selectedId.value,
      card.id,
      relationships.value,
      birthTimes.value,
    ) || '族亲'
  )
}

const nodeTagText = (card) =>
  relationHint(card) ||
  (characterById.value.get(card.id)?.deceased
    ? '已故'
    : card.ageStage || '成员')

const generationHeads = computed(() => getGenerationHeads(store.siteConfig))

const headGenerationsOf = (card) =>
  generationHeads.value
    .filter((head) => head.name === card.name)
    .map((head) => head.generation)

const headTitle = (card) =>
  headGenerationsOf(card)
    .map((generation) => `第${toChineseNumber(generation)}代家主`)
    .join('、')

const suppressCardClick = ref(false)
const cardDragId = ref(null)
let cardDrag = null
let cardClickTimer = null

const selectedCharacter = computed(() =>
  selectedId.value ? characterById.value.get(selectedId.value) ?? null : null,
)

const viewSelectedFamilyTree = () => {
  if (!selectedId.value) return
  treeFocusId.value = selectedId.value
  selectedId.value = null
  hoveredId.value = null
}

const resetTreeFocus = () => {
  treeFocusId.value = null
  selectedId.value = null
}

const switchFamily = (family) => {
  if (!family) return
  selectedId.value = null
  hoveredId.value = null
  if (family.isAll) {
    treeFocusId.value = ALL_FAMILY_KEY
    return
  }
  treeFocusId.value = family.isMain ? null : family.focusId || null
}

const setMainFamily = (family) => {
  if (!family || family.isMain || family.isAll || !family.surname) return
  const newSurname = family.surname
  const oldSurname = mainSurname.value
  const oldName = store.siteConfig.familyName || ''
  const newName = family.label || `${newSurname}家族`

  if (oldSurname && oldSurname !== newSurname && oldName) {
    store.siteConfig.familyNames = {
      ...(store.siteConfig.familyNames ?? {}),
      [oldSurname]: oldName,
    }
  }

  const heads = { ...(store.siteConfig.familyHeads ?? {}) }
  const currentGeneration = String(Number(store.siteConfig.generation) || 1)
  const oldHeadName =
    store.siteConfig.generationHeads?.[currentGeneration] ??
    store.siteConfig.headOfFamily ??
    ''
  const oldHead = oldHeadName
    ? store.characters.find((person) => person.name === oldHeadName)
    : null
  const oldHeadId = heads.__main__ || oldHead?.id
  if (oldSurname && oldSurname !== newSurname && oldHeadId) {
    heads[oldSurname] = oldHeadId
  }
  const newHeadId =
    family.focusId && characterById.value.has(family.focusId)
      ? family.focusId
      : store.characters.find((person) => getSurname(person) === newSurname)
          ?.id ?? ''
  if (newHeadId) heads.__main__ = newHeadId
  else delete heads.__main__
  store.siteConfig.familyHeads = heads

  store.siteConfig.mainFamilyKey = newSurname
  store.siteConfig.familyName = newName

  const newHead = characterById.value.get(newHeadId)
  const generationHeads = { ...(store.siteConfig.generationHeads ?? {}) }
  if (newHead) generationHeads[currentGeneration] = newHead.name
  else delete generationHeads[currentGeneration]
  store.siteConfig.generationHeads = generationHeads
  store.siteConfig.headOfFamily = newHead?.name ?? ''

  selectedId.value = null
  hoveredId.value = null
  treeFocusId.value = newHeadId || null
  ElMessage.success(`已将「${newName}」设为主家族`)
}

const selectCard = (card) => {
  if (suppressCardClick.value) {
    suppressCardClick.value = false
    return
  }
  selectedId.value = card.id
}

const startCardDrag = (event, card) => {
  if (event.button !== 0) return
  const stored = manualOffsets.value[card.id] ?? {}
  cardDrag = {
    id: card.id,
    startX: event.clientX,
    startY: event.clientY,
    baseDx: Number(stored.dx) || 0,
    baseDy: Number(stored.dy) || 0,
    moved: false,
  }
  cardDragId.value = card.id
  window.addEventListener('mousemove', moveCard)
  window.addEventListener('mouseup', endCardDrag)
}

const moveCard = (event) => {
  if (!cardDrag) return
  const dx = (event.clientX - cardDrag.startX) / zoom.value
  const dy = (event.clientY - cardDrag.startY) / zoom.value
  if (!cardDrag.moved && Math.abs(dx) + Math.abs(dy) < 4) return
  cardDrag.moved = true
  dragOffsets.value = {
    ...dragOffsets.value,
    [cardDrag.id]: { dx: cardDrag.baseDx + dx, dy: cardDrag.baseDy + dy },
  }
}

const endCardDrag = () => {
  window.removeEventListener('mousemove', moveCard)
  window.removeEventListener('mouseup', endCardDrag)
  if (!cardDrag) return
  const { id, moved } = cardDrag
  const offset = dragOffsets.value[id]
  if (moved && offset) {
    store.treeOffsets = {
      ...(store.treeOffsets ?? {}),
      [id]: { dx: Math.round(offset.dx), dy: Math.round(offset.dy) },
    }
    suppressCardClick.value = true
    clearTimeout(cardClickTimer)
    cardClickTimer = setTimeout(() => {
      suppressCardClick.value = false
    }, 80)
  }
  dragOffsets.value = {}
  cardDrag = null
  cardDragId.value = null
}

const resetManualLayout = () => {
  if (!hasManualLayout.value) return
  store.treeOffsets = {}
  dragOffsets.value = {}
  ElMessage.success('已恢复自动布局')
  nextTick(() => fitView(true))
}

const openProfile = (card) => {
  router.push(`/character/${card.id}`)
}

const relationFormVisible = ref(false)
const relationFromId = ref('')
const relationToId = ref('')

const handleCardContextmenu = (event, card) => {
  const menuWidth = 156
  const menuHeight = 92
  cardMenu.value = {
    cardId: card.id,
    x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8)),
    y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8)),
  }
}

const showForm = ref(false)
const editingCharacter = ref(null)

const defaultPartnerId = computed(() => {
  const person = selectedCharacter.value
  if (!person) return ''
  const partners = getPartnerIds(
    store.characters,
    person.id,
    relationships.value,
  )
  if (!partners.length) return ''
  const coParentCounts = new Map()
  for (const child of store.characters) {
    const parentIds = getParentIds(child)
    if (!parentIds.includes(person.id)) continue
    for (const id of parentIds) {
      if (id === person.id) continue
      coParentCounts.set(id, (coParentCounts.get(id) ?? 0) + 1)
    }
  }
  return partners
    .slice()
    .sort((a, b) => (coParentCounts.get(b) ?? 0) - (coParentCounts.get(a) ?? 0))[0]
})

const defaultParentIds = computed(() => {
  if (!selectedId.value) return []
  return defaultPartnerId.value
    ? [selectedId.value, defaultPartnerId.value]
    : [selectedId.value]
})

const openAdd = () => {
  editingCharacter.value = null
  showForm.value = true
}

const addPersonFromCard = () => {
  const cardId = cardMenu.value?.cardId
  closeCardMenu()
  if (!cardId) return
  selectedId.value = cardId
  hoveredId.value = null
  openAdd()
}

const editRelationFromCard = () => {
  const cardId = cardMenu.value?.cardId
  closeCardMenu()
  if (!cardId) return
  if (!selectedId.value || selectedId.value === cardId) {
    ElMessage.info('请先单击选中另一个人物，再右键此人编辑关系')
    return
  }
  relationFromId.value = selectedId.value
  relationToId.value = cardId
  relationFormVisible.value = true
}

const saveCharacter = (character) => {
  const index = store.characters.findIndex((item) => item.id === character.id)
  const previous = index === -1 ? null : store.characters[index]
  if (previous && previous.name !== character.name) {
    renameHeadReferences(store, previous.name, character.name)
  }
  if (index === -1) store.characters.push(character)
  else store.characters.splice(index, 1, character)
  selectedId.value = character.id
}

const removeSelectedCharacter = async () => {
  const current = store.characters.find(
    (character) => character.id === selectedId.value,
  )
  if (!current) {
    ElMessage.info('请先单击选中一个人物')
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
  selectedId.value = null
  hoveredId.value = null
  ElMessage.success('人物已删除')
}

const familyEditVisible = ref(false)
const familyNameDraft = ref('')
const familyHeadDraft = ref('')

const mainHeadId = computed(() => {
  const generation = Number(store.siteConfig.generation) || 1
  const heads = store.siteConfig.generationHeads ?? {}
  const name = (
    heads[String(generation)] ??
    store.siteConfig.headOfFamily ??
    ''
  ).trim()
  const byName = name
    ? headOptions.value.find((person) => person.name === name)
    : null
  if (byName) return byName.id
  const saved = store.siteConfig.familyHeads?.__main__
  return headOptions.value.some((person) => person.id === saved) ? saved : ''
})

const openFamilyEdit = () => {
  if (isAllTree.value) {
    ElMessage.info('请先切换到具体家族，再编辑家族信息')
    return
  }
  familyNameDraft.value = currentFamilyLabel.value
  familyHeadDraft.value =
    isFocused.value && !isMainFamilyFocus.value
      ? savedFamilyHeadId.value
      : mainHeadId.value
  familyEditVisible.value = true
}

const saveFamilyEdit = () => {
  const name = familyNameDraft.value.trim()
  if (!name) {
    ElMessage.warning('请输入家族名称')
    return
  }
  const isMainView = !(isFocused.value && !isMainFamilyFocus.value)
  const headId = familyHeadDraft.value || ''
  const headKey = isMainView ? '__main__' : focusFamilyKey.value

  if (isMainView) {
    store.siteConfig.familyName = name
    store.siteConfig.mainFamilyKey = mainSurname.value
  } else {
    store.siteConfig.familyNames = {
      ...(store.siteConfig.familyNames ?? {}),
      [focusFamilyKey.value]: name,
    }
  }

  store.siteConfig.familyHeads = {
    ...(store.siteConfig.familyHeads ?? {}),
    [headKey]: headId,
  }

  if (isMainView) {
    const generationKey = String(Number(store.siteConfig.generation) || 1)
    const heads = { ...(store.siteConfig.generationHeads ?? {}) }
    const selected = headId ? characterById.value.get(headId) : null
    if (selected) heads[generationKey] = selected.name
    else delete heads[generationKey]
    store.siteConfig.generationHeads = heads
    store.siteConfig.headOfFamily = selected?.name ?? ''
  }

  familyEditVisible.value = false
  selectedId.value = null
  hoveredId.value = null
  if (headId) {
    treeFocusId.value = headId
  } else if (isMainView) {
    treeFocusId.value = null
  }
  ElMessage.success('家族信息已更新')
}

const wrapRef = ref(null)
const zoom = ref(1)
const pan = ref({ x: 0, y: 0 })
const isPanning = ref(false)
const isFullscreen = ref(false)
const suppressCanvasClick = ref(false)
let panOrigin = null

const fitView = (withZoom = false) => {
  const wrap = wrapRef.value
  const data = layout.value
  if (!wrap || !data.cards.length) return
  const rect = wrap.getBoundingClientRect()
  const bounds =
    data.bounds ?? { minX: 0, minY: 0, maxX: data.width, maxY: data.height }
  const contentWidth = Math.max(1, bounds.maxX - bounds.minX)
  const contentHeight = Math.max(1, bounds.maxY - bounds.minY)
  if (withZoom) {
    const scale = Math.min(
      (rect.width - 48) / contentWidth,
      (rect.height - 48) / contentHeight,
      1,
    )
    zoom.value = Math.min(1.2, Math.max(0.45, scale))
  }
  const scale = zoom.value
  const x =
    contentWidth * scale < rect.width
      ? (rect.width - contentWidth * scale) / 2 - bounds.minX * scale
      : 24 - bounds.minX * scale
  pan.value = { x, y: 24 - bounds.minY * scale }
}

const centerCardInView = (id) => {
  const wrap = wrapRef.value
  const card = layout.value.cards.find((item) => item.id === id)
  if (!wrap || !card) return
  const rect = wrap.getBoundingClientRect()
  pan.value = {
    x: rect.width / 2 - (card.x + card.width / 2) * zoom.value,
    y: rect.height / 2 - (card.y + card.height / 2) * zoom.value,
  }
}

const applyZoom = (next, anchor = null) => {
  const wrap = wrapRef.value
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  const ax = anchor ? anchor.x : rect.width / 2
  const ay = anchor ? anchor.y : rect.height / 2
  const previous = zoom.value
  const target = Math.min(1.8, Math.max(0.4, Math.round(next * 100) / 100))
  if (target === previous) return
  const canvasX = (ax - pan.value.x) / previous
  const canvasY = (ay - pan.value.y) / previous
  pan.value = { x: ax - canvasX * target, y: ay - canvasY * target }
  zoom.value = target
}

const handleWheel = (event) => {
  const wrap = wrapRef.value
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  applyZoom(zoom.value * (event.deltaY > 0 ? 0.9 : 1.1), {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  })
}

const movePan = (event) => {
  if (!panOrigin) return
  const dx = event.clientX - panOrigin.startX
  const dy = event.clientY - panOrigin.startY
  if (Math.abs(dx) + Math.abs(dy) > 3) suppressCanvasClick.value = true
  pan.value = { x: panOrigin.panX + dx, y: panOrigin.panY + dy }
}

const endPan = () => {
  isPanning.value = false
  panOrigin = null
  window.removeEventListener('mousemove', movePan)
  window.removeEventListener('mouseup', endPan)
}

const startPan = (event) => {
  if (event.button !== 0) return
  isPanning.value = true
  suppressCanvasClick.value = false
  panOrigin = {
    startX: event.clientX,
    startY: event.clientY,
    panX: pan.value.x,
    panY: pan.value.y,
  }
  window.addEventListener('mousemove', movePan)
  window.addEventListener('mouseup', endPan)
}

const handleCanvasClick = () => {
  if (suppressCanvasClick.value) {
    suppressCanvasClick.value = false
    return
  }
  selectedId.value = null
}

const handleFullscreenChange = () => {
  isFullscreen.value = document.fullscreenElement === wrapRef.value
  nextTick(() => fitView(false))
}

const toggleFullscreen = async () => {
  const wrap = wrapRef.value
  if (!wrap) return
  try {
    if (document.fullscreenElement === wrap) await document.exitFullscreen()
    else await wrap.requestFullscreen()
  } catch {
    ElMessage.warning('当前浏览器不支持全屏')
  }
}

onMounted(() => {
  nextTick(() => fitView(true))
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  document.addEventListener('click', closeCardMenu)
  document.addEventListener('keydown', handleGlobalKeydown)
})

onBeforeUnmount(() => {
  endPan()
  window.removeEventListener('mousemove', moveCard)
  window.removeEventListener('mouseup', endCardDrag)
  clearTimeout(cardClickTimer)
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  document.removeEventListener('click', closeCardMenu)
  document.removeEventListener('keydown', handleGlobalKeydown)
})

watch(
  () => [layout.value.width, layout.value.height],
  () => {
    if (cardDrag) return
    nextTick(() => {
      if (!cardDrag) fitView(false)
    })
  },
)

watch(treeFocusId, () => {
  nextTick(() => fitView(true))
})

watch(selectedId, (id) => {
  if (!id) return
  nextTick(() => centerCardInView(id))
})

watch(
  () => store.characters.map((character) => character.id).join('|'),
  () => {
    if (
      treeFocusId.value &&
      treeFocusId.value !== ALL_FAMILY_KEY &&
      !characterById.value.has(treeFocusId.value)
    ) {
      treeFocusId.value = null
    }
  },
)
</script>

<template>
  <div class="family-tree-page">
    <header class="page-head">
      <h1 class="page-title">家族族谱</h1>
      <p class="page-subtitle">
        单击选中（左上角可查看其族谱） · 拖动人物手动排版 · 双击看档案 · 右键添加人物或编辑关系 · 拖动空白平移
      </p>
      <div class="head-actions">
        <el-button
          type="warning"
          plain
          round
          :disabled="!hasManualLayout"
          @click="resetManualLayout"
        >
          恢复自动布局
        </el-button>
        <el-button type="danger" plain round @click="removeSelectedCharacter">
          删除人物
        </el-button>
        <el-button type="primary" plain round @click="openAdd">
          添加人物
        </el-button>
      </div>
    </header>

    <div class="tree-body">
      <aside class="family-sidebar">
        <div class="sidebar-head">
          <span class="sidebar-title">族谱列表</span>
          <span class="sidebar-count">{{ filteredFamilyCatalog.length }}</span>
        </div>
        <el-input
          v-model="familyQuery"
          class="family-search"
          size="small"
          clearable
          placeholder="搜索族谱或成员"
        />
        <div class="family-list">
          <p v-if="!filteredFamilyCatalog.length" class="family-empty">
            没有匹配的族谱
          </p>
          <div
            v-for="family in filteredFamilyCatalog"
            :key="family.key"
            class="family-item-wrap"
          >
            <button
              type="button"
              class="family-item"
              :class="{
                'is-active': family.key === currentFamilyKey,
                'has-set-main': !family.isMain && !family.isAll,
                'is-overview': family.isAll,
              }"
              :title="family.label"
              @click="switchFamily(family)"
            >
              <span class="family-item-name">{{ family.label }}</span>
              <span v-if="family.isMain" class="family-item-badge">
                主家族
              </span>
            </button>
            <button
              v-if="!family.isMain && !family.isAll"
              type="button"
              class="family-item-set"
              title="设为主家族"
              aria-label="设为主家族"
              @click.stop="setMainFamily(family)"
            >
              ☆
            </button>
          </div>
        </div>
      </aside>

      <el-card class="tree-card" shadow="never">
      <div v-if="isFocused || isAllTree" class="tree-focus-bar">
        <span class="tree-focus-label">
          当前族谱：{{ currentFamilyLabel }}（{{
            isAllTree ? '显示全部人物' : '仅显示该姓家族成员与伴侣'
          }}）
        </span>
        <el-button type="primary" plain round size="small" @click="resetTreeFocus">
          返回主家族
        </el-button>
      </div>
      <div
        v-if="layout.cards.length"
        ref="wrapRef"
        class="tree-wrap"
        :class="{ 'is-panning': isPanning }"
        @mousedown="startPan"
        @click="handleCanvasClick"
        @wheel.prevent="handleWheel"
      >
        <div
          v-if="selectedCharacter"
          class="tree-view-action"
          @mousedown.stop
          @click.stop
        >
          <el-button
            type="primary"
            plain
            round
            size="small"
            :title="`查看${selectedCharacter.name}的族谱`"
            @click.stop="viewSelectedFamilyTree"
          >
            查看族谱
          </el-button>
        </div>
        <div
          class="tree-canvas"
          :style="{
            width: `${layout.width}px`,
            height: `${layout.height}px`,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }"
        >
          <svg
            class="tree-lines"
            :width="layout.width"
            :height="layout.height"
            :viewBox="`0 0 ${layout.width} ${layout.height}`"
            aria-hidden="true"
          >
            <path
              v-for="(link, index) in layout.links"
              :key="`link-${index}`"
              :d="link"
              class="tree-line"
            />
            <path
              v-for="(marriage, index) in layout.marriages"
              :key="`marriage-${index}`"
              :d="marriage"
              class="tree-line tree-line--marriage"
            />
          </svg>

          <div
            v-if="layout.family"
            class="family-node"
            :class="{ 'is-focus': isFocused || isAllTree }"
            :title="isAllTree ? '总族谱：显示全部人物' : '双击编辑家族名称与家主'"
            :style="{
              left: `${layout.family.x}px`,
              top: `${layout.family.y}px`,
              width: `${layout.family.width}px`,
              height: `${layout.family.height}px`,
            }"
            @mousedown.stop
            @click.stop
            @dblclick.stop="openFamilyEdit"
          >
            <span class="family-name">
              {{ currentFamilyLabel }}
            </span>
            <span v-if="!isAllTree" class="family-hint">双击编辑</span>
            <button
              v-if="!isAllTree"
              type="button"
              class="family-edit"
              title="编辑家族名称与家主"
              @mousedown.stop
              @click.stop="openFamilyEdit"
            >
              ✎
            </button>
          </div>

          <div
            v-for="card in layout.cards"
            :key="card.id"
            class="person-card"
            :class="{
              'is-selected': card.id === selectedId,
              'is-dragging': cardDragId === card.id,
              'is-deceased': characterById.get(card.id)?.deceased,
            }"
            :style="{
              left: `${card.x}px`,
              top: `${card.y}px`,
              width: `${card.width}px`,
              height: `${card.height}px`,
            }"
            @mousedown.stop="startCardDrag($event, card)"
            @click.stop="selectCard(card)"
            @dblclick.stop="openProfile(card)"
            @mouseenter="hoveredId = card.id"
            @mouseleave="hoveredId = null"
            @contextmenu.prevent.stop="handleCardContextmenu($event, card)"
          >
            <el-avatar
              :size="44"
              :src="getProfilePhoto(characterById.get(card.id))"
              :style="getAvatarStyle(card.name)"
            >
              {{ card.name?.[0] }}
            </el-avatar>
            <div class="person-meta">
              <span class="person-name" :title="card.name">{{
                card.name
              }}</span>
              <el-tag
                size="small"
                effect="plain"
                round
                class="person-tag"
                :class="{ 'person-tag--relation': relationHint(card) }"
              >
                {{ nodeTagText(card) }}
              </el-tag>
            </div>
            <span
              v-if="isFamilyHead(card)"
              class="head-badge"
              :title="familyHeadTitle(card)"
            >
              家主
            </span>
          </div>
        </div>

        <div class="tree-toolbar" @mousedown.stop>
          <el-button
            circle
            size="small"
            title="缩小"
            @click.stop="applyZoom(zoom - 0.1)"
          >
            －
          </el-button>
          <span class="zoom-label">{{ Math.round(zoom * 100) }}%</span>
          <el-button
            circle
            size="small"
            title="放大"
            @click.stop="applyZoom(zoom + 0.1)"
          >
            ＋
          </el-button>
          <el-button
            circle
            size="small"
            title="适应视图"
            @click.stop="fitView(true)"
          >
            ⟲
          </el-button>
          <el-button
            circle
            size="small"
            :title="isFullscreen ? '退出全屏' : '全屏'"
            @click.stop="toggleFullscreen"
          >
            {{ isFullscreen ? '⤡' : '⤢' }}
          </el-button>
        </div>
      </div>
      <el-empty v-else description="还没有家庭成员" :image-size="96" />
      </el-card>
    </div>

    <div
      v-if="cardMenu"
      class="card-menu"
      :style="{ left: `${cardMenu.x}px`, top: `${cardMenu.y}px` }"
      @mousedown.stop
      @click.stop
    >
      <button type="button" class="card-menu-item" @click="addPersonFromCard">
        添加新人物
      </button>
      <button
        type="button"
        class="card-menu-item"
        :class="{
          'is-disabled': !selectedId || selectedId === cardMenu.cardId,
        }"
        @click="editRelationFromCard"
      >
        编辑关系
      </button>
    </div>

    <CharacterForm
      v-model="showForm"
      :character="editingCharacter"
      :default-parent-ids="defaultParentIds"
      @submit="saveCharacter"
    />

    <RelationshipForm
      v-model="relationFormVisible"
      :from-id="relationFromId"
      :to-id="relationToId"
    />

    <el-dialog
      v-model="familyEditVisible"
      title="编辑家族"
      width="420px"
      align-center
      :close-on-click-modal="false"
    >
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="家族名称">
          <el-input
            v-model="familyNameDraft"
            maxlength="20"
            show-word-limit
            placeholder="输入家族名称"
            @keyup.enter="saveFamilyEdit"
          />
        </el-form-item>
        <el-form-item label="家主">
          <RecentSelect
            v-model="familyHeadDraft"
            :options="headSelectOptions"
            recent-key="family-head"
            clearable
            placeholder="选择家主（可选），输入姓名可搜索"
          />
          <p class="head-hint">保存后族谱将以家主为中心展开。</p>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button round @click="familyEditVisible = false">取消</el-button>
        <el-button type="primary" round @click="saveFamilyEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.family-tree-page {
  max-width: 1160px;
  margin: 0 auto;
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
  display: flex;
  gap: 10px;
}

.tree-body {
  display: flex;
  align-items: stretch;
  gap: 16px;
}

.family-sidebar {
  display: flex;
  flex: 0 0 186px;
  flex-direction: column;
  min-height: 0;
  padding: 14px 12px;
  border: 1px solid #eef0f4;
  border-radius: 18px;
  background: linear-gradient(180deg, var(--sa-hero-bg-start), var(--sa-accent-surface));
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
}

.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px 10px;
  border-bottom: 1px solid var(--sa-hero-border);
}

.sidebar-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--sa-heading);
}

.sidebar-count {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--sa-accent-surface);
  font-size: 11px;
  color: var(--sa-accent-muted);
}

.family-search {
  margin-top: 10px;
}

.family-search :deep(.el-input__wrapper) {
  border-radius: 10px;
  background: var(--sa-hero-bg-start);
  box-shadow: 0 0 0 1px var(--sa-accent-border-soft) inset;
}

.family-empty {
  margin: 8px 4px;
  font-size: 12px;
  color: var(--sa-accent-muted);
}

.family-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  margin-top: 10px;
  overflow-y: auto;
}

.family-item-wrap {
  position: relative;
}

.family-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: var(--sa-hero-bg-start);
  color: var(--sa-heading);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease;
}

.family-item.has-set-main {
  padding-right: 36px;
}

.family-item.is-overview {
  border-style: dashed;
  background: var(--sa-accent-surface);
  color: var(--sa-accent-muted);
}

.family-item-set {
  position: absolute;
  top: 50%;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--sa-accent-muted);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transform: translateY(-50%);
  transition: color 0.18s ease, background 0.18s ease;
}

.family-item-set:hover {
  background: var(--sa-accent-surface);
  color: var(--sa-accent);
}

.family-item:hover {
  border-color: var(--sa-accent-border-soft);
  background: var(--sa-accent-surface);
}

.family-item.is-active {
  border-color: var(--sa-accent-border-hover);
  background: linear-gradient(
    135deg,
    var(--sa-hero-bg-start),
    var(--sa-accent-surface)
  );
  color: var(--sa-accent);
}

.family-item-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.family-item-badge {
  flex: none;
  padding: 1px 7px;
  border: 1px solid var(--sa-accent-border);
  border-radius: 999px;
  background: var(--sa-accent-surface);
  font-size: 10px;
  line-height: 16px;
  color: var(--sa-accent);
}

.family-item-hint {
  flex: none;
  font-size: 11px;
  color: var(--sa-accent-muted);
  opacity: 0;
  transition: opacity 0.18s ease;
}

.family-item:hover .family-item-hint,
.family-item.is-active .family-item-hint {
  opacity: 1;
}

.tree-card {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #eef0f4;
  border-radius: 18px;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.06);
}

.tree-card :deep(.el-card__body) {
  padding: 0;
}

.tree-focus-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 16px;
  border-bottom: 1px solid var(--sa-hero-border);
  background: var(--sa-accent-surface);
}

.tree-focus-label {
  overflow: hidden;
  font-size: 13px;
  color: var(--sa-accent);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tree-wrap {
  position: relative;
  height: 620px;
  overflow: hidden;
  cursor: grab;
  background:
    radial-gradient(circle at 12% 8%, var(--sa-tree-glow-1), transparent 42%),
    radial-gradient(circle at 88% 92%, var(--sa-tree-glow-2), transparent 40%),
    #fff;
}

.tree-wrap.is-panning {
  cursor: grabbing;
}

.tree-wrap:fullscreen {
  height: 100vh;
  border-radius: 0;
  background:
    radial-gradient(circle at 12% 8%, var(--sa-tree-glow-1), transparent 42%),
    radial-gradient(circle at 88% 92%, var(--sa-tree-glow-2), transparent 40%),
    #fff;
}

.tree-view-action {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 5;
}

.tree-canvas {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}

.tree-lines {
  position: absolute;
  top: 0;
  left: 0;
  overflow: visible;
  pointer-events: none;
}

.tree-line {
  fill: none;
  stroke: var(--sa-accent-border);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tree-line--marriage {
  stroke: var(--sa-accent-border-hover);
  stroke-width: 2;
}

.family-node {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 1px dashed var(--sa-accent-border);
  border-radius: 14px;
  background: linear-gradient(
    180deg,
    var(--sa-hero-bg-start),
    var(--sa-hero-bg-end)
  );
  cursor: pointer;
  user-select: none;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.family-node:hover {
  border-color: var(--sa-accent-border-hover);
  box-shadow: 0 6px 18px color-mix(in srgb, var(--sa-accent) 20%, transparent);
}

.family-name {
  max-width: 100%;
  padding: 0 8px;
  overflow: hidden;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 15px;
  font-weight: 700;
  color: var(--sa-accent);
  letter-spacing: 0.06em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.family-node.is-focus {
  border-style: solid;
  border-color: var(--sa-accent-border-hover);
  background: linear-gradient(
    180deg,
    var(--sa-accent-surface),
    var(--sa-hero-bg-end)
  );
}

.family-node.is-focus .family-name {
  font-size: 13px;
  letter-spacing: 0.02em;
}

.family-hint {
  font-size: 10px;
  color: var(--sa-accent-muted);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.family-node:hover .family-hint {
  opacity: 1;
}

.family-edit {
  position: absolute;
  top: -8px;
  right: -8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--sa-accent-border);
  border-radius: 50%;
  background: #fff;
  color: var(--sa-accent);
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.family-node:hover .family-edit {
  opacity: 1;
}

.person-card {
  position: absolute;
  z-index: 2;
  display: flex;
  box-sizing: border-box;
  gap: 10px;
  align-items: center;
  padding: 0 12px;
  border: 1px solid #eef0f4;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 4px 14px rgba(31, 45, 61, 0.08);
  cursor: grab;
  user-select: none;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.person-card:hover {
  border-color: var(--sa-accent-border-hover);
  box-shadow: 0 8px 22px color-mix(in srgb, var(--sa-accent) 18%, transparent);
}

.person-card.is-dragging {
  z-index: 4;
  cursor: grabbing;
  border-color: var(--sa-accent-border-hover);
  box-shadow: 0 14px 30px color-mix(in srgb, var(--sa-accent) 28%, transparent);
}

.person-card :deep(.el-avatar) {
  pointer-events: none;
}

.person-card :deep(.el-avatar img) {
  -webkit-user-drag: none;
}

.person-card.is-selected {
  border-color: var(--sa-accent-border-hover);
  background: var(--sa-accent-surface);
  box-shadow:
    0 0 0 2px var(--sa-accent-ring-strong),
    0 8px 22px color-mix(in srgb, var(--sa-accent) 18%, transparent);
}

.person-card.is-deceased {
  background: #f7f8fa;
}

.person-card.is-deceased :deep(.el-avatar) {
  filter: grayscale(1);
  opacity: 0.72;
}

.person-card.is-deceased .person-name {
  color: #8a94a6;
}

.person-meta {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.person-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.2;
  color: #3a4658;
  word-break: break-all;
  white-space: normal;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.person-tag {
  flex: none;
  justify-content: center;
  width: 66px;
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
  white-space: nowrap;
}

.person-tag--relation {
  --el-tag-text-color: var(--sa-accent-strong);
  --el-tag-border-color: var(--sa-accent-border-hover);
  background: linear-gradient(
    135deg,
    var(--sa-accent-tab-start),
    var(--sa-accent-tab-end)
  );
  font-weight: 600;
}

.head-badge {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 1px 7px;
  border: 1px solid var(--sa-accent-border);
  border-radius: 999px;
  background: linear-gradient(
    135deg,
    var(--sa-hero-bg-start),
    var(--sa-accent-surface)
  );
  color: var(--sa-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.04em;
  pointer-events: none;
}

.tree-toolbar {
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid #eef0f4;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 4px 16px rgba(31, 45, 61, 0.12);
}

.zoom-label {
  min-width: 38px;
  font-size: 12px;
  color: #8a94a6;
  text-align: center;
}

.head-hint {
  width: 100%;
  margin: 6px 0 0;
  font-size: 12px;
  color: #a8b0bd;
}

.card-menu {
  position: fixed;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 148px;
  padding: 6px;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 12px 30px rgba(31, 45, 61, 0.16);
}

.card-menu-item {
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #3a4658;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.card-menu-item:hover {
  background: var(--sa-accent-surface);
  color: var(--sa-accent);
}

.card-menu-item.is-disabled {
  color: #b8c0cc;
  cursor: not-allowed;
}

.card-menu-item.is-disabled:hover {
  background: transparent;
  color: #b8c0cc;
}
</style>
