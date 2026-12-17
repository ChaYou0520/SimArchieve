<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import PhotoCropper from './PhotoCropper.vue'
import RecentSelect from './RecentSelect.vue'
import RelationshipForm from './RelationshipForm.vue'
import { useFamilyStore } from '../stores/familyStore'
import { createCharacterByName } from '../utils/familyActions'
import { getFamilyMemberIds } from '../utils/familyTreeLayout'
import {
  RELATION_TYPE_LABELS,
  getCreatorId,
  getParentIds,
  getRelationLabel,
  getSurname,
  isRobot,
  withoutCreatorEdges,
} from '../utils/relations'
import { toChineseNumber } from '../utils/chineseNumber'
import {
  getProfileOptions,
  LIFETIME_WISH_NOTES,
} from '../utils/profileOptions'
import { getBirthTimes } from '../utils/storyContent'
import { CAREERS_DATA } from '../data/careers'

const props = defineProps({
  character: { type: Object, default: null },
  defaultParentIds: { type: Array, default: () => [] },
})

const store = useFamilyStore()

const emit = defineEmits(['submit'])
const visible = defineModel({ type: Boolean, default: false })

const formRef = ref(null)

const form = reactive({
  givenName: '',
  surname: '',
  gender: '',
  ageStage: '',
  quality: null,
  creatorId: '',
  species: '人类',
  deceased: false,
  zodiac: '',
  fatherName: '',
  motherName: '',
  birthRank: 1,
  traits: [],
  socialTraits: [],
  academicTraits: [],
  degree: '',
  category: '',
  branch: 'default',
  level: 1,
  title: '',
  isRetired: false,
  lifetimeRewards: [],
  photos: {},
  favorites: {
    color: '',
    food: '',
    music: '',
  },
  lifetimeWish: '',
  wishNote: '',
  wishCompleted: false,
})

const splitName = (name) => {
  const parts = String(name ?? '')
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
  if (!parts.length) return { givenName: '', surname: '' }
  return { givenName: parts[0], surname: parts.slice(1).join('·') }
}

const displayName = computed(() =>
  [form.givenName, form.surname]
    .map((part) => part.trim())
    .filter(Boolean)
    .join('·'),
)

const isRobotCharacter = computed(() => isRobot(form))

const photoKeyByStage = {
  婴儿: 'child',
  幼儿: 'toddler',
  儿童: 'child',
  青少年: 'adolescent',
  青年: 'teen',
  成年: 'adult',
  老年: 'elder',
}

const currentPhotoKey = computed(() => photoKeyByStage[form.ageStage] ?? null)
const currentPhoto = computed(() =>
  currentPhotoKey.value ? form.photos[currentPhotoKey.value] || '' : '',
)

const cropVisible = ref(false)
const cropSrc = ref('')

const handlePhotoChange = (uploadFile) => {
  const file = uploadFile.raw
  if (!file || !currentPhotoKey.value) return
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    cropSrc.value = String(reader.result ?? '')
    cropVisible.value = true
  }
  reader.readAsDataURL(file)
}

const applyPhotoCrop = (dataUrl) => {
  if (!currentPhotoKey.value || !dataUrl) return
  form.photos = { ...form.photos, [currentPhotoKey.value]: dataUrl }
}

const removePhoto = () => {
  if (!currentPhotoKey.value) return
  const photos = { ...form.photos }
  delete photos[currentPhotoKey.value]
  form.photos = photos
}

const genderOptions = [
  { label: '男', value: 'male' },
  { label: '女', value: 'female' },
]
const ageStageOptions = [
  '婴儿',
  '幼儿',
  '儿童',
  '青少年',
  '青年',
  '成年',
  '老年',
]
const qualityOptions = Array.from({ length: 10 }, (_, index) => index + 1)

const parseQuality = (value) => {
  const number = Number(value)
  return Number.isInteger(number) && number >= 1 && number <= 10 ? number : null
}

const profileOptions = computed(() => getProfileOptions(store.siteConfig))

const traitFields = ['traits', 'socialTraits', 'academicTraits']

const traitsTakenElsewhere = (key) =>
  new Set(
    traitFields
      .filter((field) => field !== key)
      .flatMap((field) => form[field] ?? []),
  )

const isTraitTaken = (trait, key) => traitsTakenElsewhere(key).has(trait)

const syncTraitField = (key) => {
  form[key] = [...new Set(form[key] ?? [])]
  for (const field of traitFields) {
    if (field === key) continue
    form[field] = (form[field] ?? []).filter(
      (trait) => !form[key].includes(trait),
    )
  }
}

const dedupeTraitFields = () => {
  const seen = new Set()
  for (const field of traitFields) {
    form[field] = (form[field] ?? []).filter((trait) => {
      if (seen.has(trait)) return false
      seen.add(trait)
      return true
    })
  }
}

const careerCategoryOptions = Object.keys(CAREERS_DATA)

const careerLevelOptionsFor = (category, branch) => {
  const levels = CAREERS_DATA[category]?.branches?.[branch]?.levels
  if (levels) {
    return Object.keys(levels)
      .map(Number)
      .sort((a, b) => a - b)
  }
  return Array.from({ length: 10 }, (_, index) => index + 1)
}

const selectedCareer = computed(() => CAREERS_DATA[form.category] ?? null)

const careerBranchOptions = computed(() =>
  Object.keys(selectedCareer.value?.branches ?? {}),
)

const showCareerBranch = computed(() => careerBranchOptions.value.length > 1)

const activeCareerBranch = computed(() => {
  if (!selectedCareer.value) return 'default'
  if (!showCareerBranch.value) {
    return careerBranchOptions.value[0] ?? 'default'
  }
  return form.branch || ''
})

const careerLevels = computed(() =>
  careerLevelOptionsFor(form.category, activeCareerBranch.value),
)

const autoCareerTitle = computed(() => {
  const levels =
    CAREERS_DATA[form.category]?.branches?.[activeCareerBranch.value]?.levels
  return levels?.[Number(form.level)] ?? ''
})

const lastAutoTitle = ref('')

const syncCareerTitle = () => {
  const autoTitle = autoCareerTitle.value
  if (!autoTitle) {
    if (form.title && form.title === lastAutoTitle.value) {
      form.title = ''
      lastAutoTitle.value = ''
    }
    return
  }
  if (!form.title || form.title === lastAutoTitle.value) {
    form.title = autoTitle
    lastAutoTitle.value = autoTitle
  }
}

const normalizeCareerSelection = () => {
  if (!selectedCareer.value || !showCareerBranch.value) {
    form.branch = careerBranchOptions.value[0] ?? 'default'
  } else if (!careerBranchOptions.value.includes(form.branch)) {
    form.branch = careerBranchOptions.value[0] ?? 'default'
  }

  const level = Number(form.level)
  if (!Number.isFinite(level) || !careerLevels.value.includes(level)) {
    form.level = careerLevels.value[0] ?? 1
  } else {
    form.level = level
  }
}

const CAREER_NONE = '__none__'

const careerCategoryModel = computed({
  get: () => form.category || CAREER_NONE,
  set: (value) => {
    if (!value || value === CAREER_NONE) {
      form.category = ''
      form.branch = 'default'
      form.level = 1
      form.title = ''
      form.isRetired = false
      lastAutoTitle.value = ''
      return
    }
    form.category = value
    normalizeCareerSelection()
  },
})

const handleCareerBranchChange = () => {
  normalizeCareerSelection()
}

watch(
  () => [form.category, form.branch, form.level],
  () => syncCareerTitle(),
)

const lastAutoWishNote = ref('')

const syncWishNoteFromSelection = () => {
  const wish = (form.lifetimeWish ?? '').trim()
  const autoNote = wish ? LIFETIME_WISH_NOTES[wish] ?? '' : ''
  if (autoNote) {
    form.wishNote = autoNote
    lastAutoWishNote.value = autoNote
    return
  }
  if (form.wishNote && form.wishNote === lastAutoWishNote.value) {
    form.wishNote = ''
  }
  lastAutoWishNote.value = ''
}

const syncLoadedWishNote = () => {
  const wish = (form.lifetimeWish ?? '').trim()
  const autoNote = wish ? LIFETIME_WISH_NOTES[wish] ?? '' : ''
  if (!autoNote) {
    lastAutoWishNote.value = ''
    return
  }
  if (!form.wishNote) {
    form.wishNote = autoNote
    lastAutoWishNote.value = autoNote
    return
  }
  lastAutoWishNote.value = form.wishNote === autoNote ? autoNote : ''
}

const favoriteSuggestions = (key) => (query, cb) => {
  const keyword = (query ?? '').trim()
  cb(
    profileOptions.value[key]
      .filter((item) => !keyword || item.includes(keyword))
      .map((item) => ({ value: item })),
  )
}

const parentOptions = computed(() =>
  store.characters.filter((item) => item.id !== props.character?.id),
)

const findCharacter = (id) => store.characters.find((item) => item.id === id)

const relationVisible = ref(false)
const relationTargetId = ref('')

const relationEdges = computed(() =>
  Array.isArray(store.relationships) ? store.relationships : [],
)

const birthTimes = computed(() => getBirthTimes(store.stories ?? []))

const familyMemberIds = computed(() =>
  getFamilyMemberIds(store.characters, relationEdges.value, store.siteConfig),
)

const characterRelations = computed(() => {
  const id = props.character?.id
  if (!id) return []
  const rows = []
  for (const edge of relationEdges.value) {
    if (!edge || (edge.fromId !== id && edge.toId !== id)) continue
    const otherId = edge.fromId === id ? edge.toId : edge.fromId
    const other = findCharacter(otherId)
    if (!other) continue
    const perspective = getRelationLabel(
      store.characters,
      id,
      otherId,
      relationEdges.value,
      birthTimes.value,
      familyMemberIds.value,
    )
    rows.push({
      edgeId: edge.id,
      otherId,
      otherName: other.name,
      label:
        perspective ||
        edge.label?.trim() ||
        RELATION_TYPE_LABELS[edge.type] ||
        '关系',
      incoming: edge.toId === id,
    })
  }
  return rows
})

const relationTargets = computed(() =>
  store.characters.filter((item) => item.id !== props.character?.id),
)

const creatorOptions = computed(() => relationTargets.value)

const relationTargetOptions = computed(() =>
  relationTargets.value.map((person) => ({
    value: person.id,
    label: person.name,
  })),
)

const openRelationEditor = (targetId) => {
  if (!props.character?.id || !targetId) return
  relationTargetId.value = targetId
  relationVisible.value = true
}

const handleCreateRelationTarget = (name) => {
  const character = createCharacterByName(store, name)
  if (character) relationTargetId.value = character.id
}

const removeRelation = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确定删除与「${row.otherName}」的这条关系吗？`,
      '删除关系',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  store.relationships = relationEdges.value.filter(
    (edge) => edge.id !== row.edgeId,
  )
  ElMessage.success('关系已删除')
}

const parentNamesFromIds = (ids) => {
  const people = ids.map((id) => findCharacter(id)).filter(Boolean)
  let father = people.find((person) => person.gender === 'male')
  let mother = people.find((person) => person.gender === 'female')
  if (!father && !mother) {
    father = people[0]
    mother = people[1]
  } else if (!father) {
    father = people.find((person) => person.id !== mother?.id)
  } else if (!mother) {
    mother = people.find((person) => person.id !== father?.id)
  }
  return { fatherName: father?.name ?? '', motherName: mother?.name ?? '' }
}

const fetchParentSuggestions = (query, cb) => {
  const keyword = (query ?? '').trim()
  cb(
    parentOptions.value
      .filter(
        (person) => person.name && (!keyword || person.name.includes(keyword)),
      )
      .map((person) => ({ value: person.name })),
  )
}

const resolveParentId = (name) => {
  const keyword = (name ?? '').trim()
  if (!keyword) return null
  const exact = parentOptions.value.find((item) => item.name === keyword)
  if (exact) return exact.id
  const matches = parentOptions.value.filter((item) =>
    item.name.includes(keyword),
  )
  return matches.length === 1 ? matches[0].id : null
}

const normalizeParentField = (field) => {
  const keyword = form[field]?.trim()
  if (!keyword) {
    form[field] = ''
    return
  }
  const matchedId = resolveParentId(keyword)
  const matched = parentOptions.value.find((item) => item.id === matchedId)
  form[field] = matched?.name ?? keyword
}

const rules = computed(() => ({
  givenName: [{ required: true, message: '请输入名字', trigger: 'blur' }],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }],
  ...(isRobotCharacter.value
    ? {
        quality: [
          { required: true, message: '请选择品质', trigger: 'change' },
        ],
      }
    : {
        ageStage: [
          { required: true, message: '请选择年龄阶段', trigger: 'change' },
        ],
      }),
}))

const speciesFromParents = (parents) => {
  const mother = parents.find((person) => person.gender === 'female')
  const source = mother ?? parents[0]
  const species = String(source?.species ?? '').trim()
  return species || '人类'
}

watch(
  [visible, () => props.character],
  ([open, character]) => {
    if (!open) return
    if (!character) {
      const parentIds = [...props.defaultParentIds]
      const parents = parentIds.map((id) => findCharacter(id)).filter(Boolean)
      const mother = parents.find((person) => person.gender === 'female')
      const surnameSource = mother ?? parents[0]
      const rankSource = mother ?? parents[0]
      const siblingCount = rankSource
        ? store.characters.filter((person) =>
            getParentIds(person).includes(rankSource.id),
          ).length
        : 0
      Object.assign(form, {
        givenName: '',
        surname: getSurname(surnameSource),
        gender: '',
        ageStage: '',
        quality: null,
        creatorId: '',
        species: speciesFromParents(parents),
        deceased: false,
        zodiac: '',
        ...parentNamesFromIds(parentIds),
        birthRank: siblingCount + 1,
        traits: [],
        socialTraits: [],
        academicTraits: [],
        degree: '',
        category: '',
        branch: 'default',
        level: 1,
        title: '',
        isRetired: false,
        lifetimeRewards: [],
        photos: {},
        favorites: { color: '', food: '', music: '' },
        lifetimeWish: '',
        wishNote: '',
        wishCompleted: false,
      })
      lastAutoTitle.value = ''
      normalizeCareerSelection()
      lastAutoWishNote.value = ''
      formRef.value?.clearValidate()
      return
    }
    const parentIds = getParentIds(character)
    const parents = parentIds.map((id) => findCharacter(id)).filter(Boolean)
    const parsedName = splitName(character.name)
    const hasStoredName = Boolean(character.givenName || character.surname)
    Object.assign(form, {
      givenName: hasStoredName
        ? (character.givenName ?? '')
        : parsedName.givenName,
      surname: hasStoredName ? (character.surname ?? '') : parsedName.surname,
      gender: character.gender ?? '',
      ageStage: character.ageStage ?? '',
      quality: parseQuality(character.quality),
      creatorId: getCreatorId(store.relationships, character.id),
      species: character.species || speciesFromParents(parents),
      deceased: character.deceased ?? false,
      zodiac: character.zodiac ?? '',
      ...parentNamesFromIds(parentIds),
      birthRank: character.birthRank ?? 1,
      traits: [...(character.traits ?? [])],
      socialTraits: [...(character.socialTraits ?? [])],
      academicTraits: [...(character.academicTraits ?? [])],
      degree: character.degree ?? '',
      category: character.category ?? '',
      branch: character.branch ?? 'default',
      level: character.level ?? 1,
      title: character.title ?? '',
      isRetired: character.isRetired ?? false,
      lifetimeRewards: [...(character.lifetimeRewards ?? [])],
      photos: { ...(character.photos ?? {}) },
      favorites: {
        color: character.favorites?.color ?? '',
        food: character.favorites?.food ?? '',
        music: character.favorites?.music ?? '',
      },
      lifetimeWish: character.lifetimeWish ?? '',
      wishNote: character.wishNote ?? '',
      wishCompleted: character.wishCompleted ?? false,
    })
    normalizeCareerSelection()
    const loadedAutoTitle = autoCareerTitle.value
    lastAutoTitle.value =
      loadedAutoTitle && loadedAutoTitle === form.title ? loadedAutoTitle : ''
    syncCareerTitle()
    syncLoadedWishNote()
    formRef.value?.clearValidate()
  },
  { immediate: true },
)

const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  dedupeTraitFields()
  normalizeCareerSelection()
  syncCareerTitle()
  const unmatched = isRobotCharacter.value
    ? []
    : [form.fatherName, form.motherName].filter(
        (name) => name?.trim() && !resolveParentId(name),
      )
  if (unmatched.length) {
    ElMessage.warning(`未找到成员：${unmatched.join('、')}，将忽略该父母`)
  }
  const parentIds = isRobotCharacter.value
    ? []
    : [
        ...new Set(
          [
            resolveParentId(form.fatherName),
            resolveParentId(form.motherName),
          ].filter(Boolean),
        ),
      ]
  const { availablePoints: _removedPoints, ...baseCharacter } =
    props.character ?? {}
  const givenName = form.givenName.trim()
  const surname = form.surname.trim()
  const characterId =
    props.character?.id ??
    `char-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  if (isRobotCharacter.value) {
    const creatorId =
      form.creatorId &&
      form.creatorId !== characterId &&
      store.characters.some((item) => item.id === form.creatorId)
        ? form.creatorId
        : ''
    const rest = withoutCreatorEdges(store.relationships, characterId)
    store.relationships = creatorId
      ? [
          ...rest,
          {
            id: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            fromId: characterId,
            toId: creatorId,
            type: 'creator',
          },
        ]
      : rest
  }
  emit('submit', {
    ...baseCharacter,
    id: characterId,
    parentIds,
    parentId: parentIds[0] ?? null,
    name: [givenName, surname].filter(Boolean).join('·'),
    givenName,
    surname,
    gender: form.gender,
    ageStage: isRobotCharacter.value ? '' : form.ageStage,
    quality: isRobotCharacter.value ? parseQuality(form.quality) : null,
    species: (form.species ?? '').trim(),
    deceased: form.deceased,
    zodiac: form.zodiac,
    birthRank: form.birthRank ?? 1,
    traits: [...form.traits],
    socialTraits: [...form.socialTraits],
    academicTraits: [...form.academicTraits],
    degree: form.degree,
    category: (form.category ?? '').trim(),
    branch: form.branch || 'default',
    level: Number(form.level) || 1,
    title: (form.title ?? '').trim(),
    isRetired: form.isRetired,
    lifetimeRewards: [...form.lifetimeRewards],
    photos: { ...form.photos },
    favorites: { ...form.favorites },
    lifetimeWish: (form.lifetimeWish ?? '').trim(),
    wishNote: (form.wishNote ?? '').trim(),
    wishCompleted: form.wishCompleted,
  })
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="character ? '编辑人物档案' : '新增人物'"
    width="560px"
    align-center
    append-to-body
    :close-on-click-modal="false"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="character-form"
    >
      <el-form-item label="姓名" prop="givenName">
        <div class="name-field">
          <el-input
            v-model="form.givenName"
            placeholder="名（在前）"
            maxlength="12"
            show-word-limit
          />
          <span class="name-dot" aria-hidden="true">·</span>
          <el-input
            v-model="form.surname"
            placeholder="姓（在后）"
            maxlength="12"
            show-word-limit
          />
        </div>
        <p class="name-preview">
          显示为：{{ displayName || '（待填写名字）' }}
        </p>
      </el-form-item>

      <el-form-item label="性别" prop="gender">
        <el-select
          v-model="form.gender"
          placeholder="请选择性别（必选）"
          style="width: 100%"
        >
          <el-option
            v-for="option in genderOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item v-if="isRobotCharacter" label="品质" prop="quality">
        <el-select
          v-model="form.quality"
          placeholder="选择品质（1-10级）"
          style="width: 100%"
        >
          <el-option
            v-for="level in qualityOptions"
            :key="level"
            :label="`${level}级`"
            :value="level"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-else label="年龄阶段" prop="ageStage">
        <el-select
          v-model="form.ageStage"
          placeholder="选择年龄阶段"
          style="width: 100%"
        >
          <el-option
            v-for="stage in ageStageOptions"
            :key="stage"
            :label="stage"
            :value="stage"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="种族">
        <el-select
          v-model="form.species"
          placeholder="选择种族"
          filterable
          clearable
          style="width: 100%"
        >
          <el-option
            v-for="species in profileOptions.species"
            :key="species"
            :label="species"
            :value="species"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="生命状态">
        <div class="status-field">
          <el-switch
            v-model="form.deceased"
            active-text="已故"
            inactive-text="在世"
            style="--el-switch-on-color: #9aa3b2"
          />
          <span class="status-hint">
            标记为已故后仍保留在族谱和亲属关系中
          </span>
        </div>
      </el-form-item>

      <el-form-item label="星座">
        <el-select
          v-model="form.zodiac"
          placeholder="选择星座"
          clearable
          style="width: 100%"
        >
          <el-option
            v-for="sign in profileOptions.zodiac"
            :key="sign"
            :label="sign"
            :value="sign"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="大学学位">
        <el-select
          v-model="form.degree"
          placeholder="选择大学学位"
          clearable
          style="width: 100%"
        >
          <el-option label="无" value="" />
          <el-option
            v-for="degree in profileOptions.degrees"
            :key="degree"
            :label="degree"
            :value="degree"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="职业大类">
        <el-select
          v-model="careerCategoryModel"
          filterable
          allow-create
          default-first-option
          placeholder="选择或输入职业"
          style="width: 100%"
        >
          <el-option label="无" :value="CAREER_NONE" />
          <el-option
            v-for="career in careerCategoryOptions"
            :key="career"
            :label="career"
            :value="career"
          />
        </el-select>
      </el-form-item>

      <el-form-item v-if="showCareerBranch" label="职业分支">
        <el-select
          v-model="form.branch"
          placeholder="选择职业分支"
          style="width: 100%"
          @change="handleCareerBranchChange"
        >
          <el-option
            v-for="branch in careerBranchOptions"
            :key="branch"
            :label="branch"
            :value="branch"
          />
        </el-select>
      </el-form-item>

      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="职业等级">
            <el-select
              v-model="form.level"
              placeholder="选择等级"
              style="width: 100%"
            >
              <el-option
                v-for="level in careerLevels"
                :key="level"
                :label="`第${level}级`"
                :value="level"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="16">
          <el-form-item label="当前头衔">
            <el-input
              v-model="form.title"
              placeholder="选择职业后自动填入，也可手动修改"
              clearable
              maxlength="40"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="职业状态">
        <div class="status-field">
          <el-switch
            v-model="form.isRetired"
            active-text="退休/失业"
            inactive-text="在职"
            style="--el-switch-on-color: #9aa3b2"
          />
          <span class="status-hint">
            退休或失业后仍保留职业与头衔记录
          </span>
        </div>
      </el-form-item>

      <el-row v-if="!isRobotCharacter" :gutter="16">
        <el-col :span="12">
          <el-form-item label="爸爸">
            <el-autocomplete
              v-model="form.fatherName"
              :fetch-suggestions="fetchParentSuggestions"
              placeholder="输入姓名自动匹配"
              clearable
              :trigger-on-focus="true"
              style="width: 100%"
              @blur="normalizeParentField('fatherName')"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="妈妈">
            <el-autocomplete
              v-model="form.motherName"
              :fetch-suggestions="fetchParentSuggestions"
              placeholder="输入姓名自动匹配"
              clearable
              :trigger-on-focus="true"
              style="width: 100%"
              @blur="normalizeParentField('motherName')"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item v-if="isRobotCharacter" label="创造者">
        <el-select
          v-model="form.creatorId"
          placeholder="选择创造者"
          filterable
          clearable
          style="width: 100%"
        >
          <el-option
            v-for="person in creatorOptions"
            :key="person.id"
            :label="person.name"
            :value="person.id"
          />
        </el-select>
      </el-form-item>

      <el-form-item v-if="character" label="人物关系">
        <div class="relation-field">
          <div v-if="characterRelations.length" class="relation-list">
            <div
              v-for="row in characterRelations"
              :key="row.edgeId"
              class="relation-row"
            >
              <span class="relation-arrow" aria-hidden="true">
                {{ row.incoming ? '←' : '→' }}
              </span>
              <span class="relation-name">{{ row.otherName }}</span>
              <span class="relation-label">{{ row.label }}</span>
              <div class="relation-actions">
                <el-button
                  link
                  type="primary"
                  size="small"
                  @click="openRelationEditor(row.otherId)"
                >
                  编辑
                </el-button>
                <el-button
                  link
                  type="danger"
                  size="small"
                  @click="removeRelation(row)"
                >
                  删除
                </el-button>
              </div>
            </div>
          </div>
          <p v-else class="relation-empty">
            还没有记录关系，可在下方添加。
          </p>
          <div class="relation-add">
            <RecentSelect
              v-model="relationTargetId"
              :options="relationTargetOptions"
              recent-key="character-relation-target"
              clearable
              creatable
              placeholder="选择另一位成员，输入姓名可搜索，回车创建"
              class="relation-target"
              @create="handleCreateRelationTarget"
            />
            <el-button
              round
              :disabled="!relationTargetId"
              @click="openRelationEditor(relationTargetId)"
            >
              编辑关系
            </el-button>
          </div>
          <p class="relation-hint">
            箭头表示记录方向（→ 本人物填写，← 对方填写）；心仪对象为单向关系。
          </p>
        </div>
      </el-form-item>

      <el-form-item label="排行">
        <div class="rank-field">
          <el-input-number
            v-model="form.birthRank"
            :min="1"
            :max="99"
            controls-position="right"
          />
          <span class="rank-preview">
            第{{ toChineseNumber(form.birthRank) }}子
          </span>
        </div>
      </el-form-item>

      <el-form-item v-if="!isRobotCharacter" label="阶段照片">
        <div class="photo-field">
          <div class="photo-preview">
            <img v-if="currentPhoto" :src="currentPhoto" alt="照片预览" />
            <span v-else class="photo-empty">暂无</span>
          </div>
          <div class="photo-actions">
            <el-upload
              :auto-upload="false"
              :show-file-list="false"
              accept="image/*"
              :disabled="!currentPhotoKey"
              :on-change="handlePhotoChange"
            >
              <el-button size="small" round :disabled="!currentPhotoKey">
                选择图片
              </el-button>
            </el-upload>
            <el-button
              v-if="currentPhoto"
              size="small"
              round
              @click="removePhoto"
            >
              移除
            </el-button>
            <p class="photo-hint">
              {{
                currentPhotoKey
                  ? '上传后按 3:4 裁剪并保存至对应阶段'
                  : '请先选择年龄阶段'
              }}
            </p>
          </div>
        </div>
      </el-form-item>

      <el-form-item label="特征">
        <el-select
          v-model="form.traits"
          multiple
          filterable
          allow-create
          default-first-option
          placeholder="选择或输入新特征"
          style="width: 100%"
          @change="syncTraitField('traits')"
        >
          <el-option
            v-for="trait in profileOptions.traits"
            :key="trait"
            :label="trait"
            :value="trait"
            :disabled="isTraitTaken(trait, 'traits')"
          />
        </el-select>
      </el-form-item>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="社交特征">
            <el-select
              v-model="form.socialTraits"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="选择或输入"
              style="width: 100%"
              @change="syncTraitField('socialTraits')"
            >
              <el-option
                v-for="trait in profileOptions.traits"
                :key="trait"
                :label="trait"
                :value="trait"
                :disabled="isTraitTaken(trait, 'socialTraits')"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="学术特征">
            <el-select
              v-model="form.academicTraits"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="选择或输入"
              style="width: 100%"
              @change="syncTraitField('academicTraits')"
            >
              <el-option
                v-for="trait in profileOptions.traits"
                :key="trait"
                :label="trait"
                :value="trait"
                :disabled="isTraitTaken(trait, 'academicTraits')"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <p class="trait-hint">
        三类特征共用同一组预设选项，同一条特征不能重复出现在多个分类中。
      </p>

      <el-form-item label="终生期望奖励">
        <el-select
          v-model="form.lifetimeRewards"
          multiple
          filterable
          allow-create
          default-first-option
          placeholder="选择或输入新的奖励"
          style="width: 100%"
        >
          <el-option
            v-for="reward in profileOptions.lifetimeRewards"
            :key="reward"
            :label="reward"
            :value="reward"
          />
        </el-select>
      </el-form-item>

      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="喜好颜色">
            <el-autocomplete
              v-model="form.favorites.color"
              :fetch-suggestions="favoriteSuggestions('favoriteColor')"
              placeholder="如：暖黄色"
              clearable
              :trigger-on-focus="true"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="喜好食物">
            <el-autocomplete
              v-model="form.favorites.food"
              :fetch-suggestions="favoriteSuggestions('favoriteFood')"
              placeholder="如：烤鲑鱼"
              clearable
              :trigger-on-focus="true"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="喜好音乐">
            <el-autocomplete
              v-model="form.favorites.music"
              :fetch-suggestions="favoriteSuggestions('favoriteMusic')"
              placeholder="如：流行乐"
              clearable
              :trigger-on-focus="true"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="终生期望">
        <div class="wish-field">
          <el-select
            v-model="form.lifetimeWish"
            filterable
            allow-create
            default-first-option
            clearable
            placeholder="选择或输入终生期望"
            class="wish-input"
            @change="syncWishNoteFromSelection"
          >
            <el-option
              v-for="wish in profileOptions.lifetimeWish"
              :key="wish"
              :label="wish"
              :value="wish"
            />
          </el-select>
          <el-button
            round
            class="wish-toggle"
            :class="{ checked: form.wishCompleted }"
            @click="form.wishCompleted = !form.wishCompleted"
          >
            <span class="wish-check" aria-hidden="true">
              {{ form.wishCompleted ? '✓' : '☐' }}
            </span>
            已完成期望
          </el-button>
        </div>
      </el-form-item>

      <el-form-item label="期望备注">
        <el-input
          v-model="form.wishNote"
          type="textarea"
          :rows="2"
          maxlength="200"
          show-word-limit
          resize="none"
          placeholder="记录期望的进度、达成方式或其他备注"
        />
      </el-form-item>
    </el-form>

    <RelationshipForm
      v-if="character"
      v-model="relationVisible"
      :from-id="character.id"
      :to-id="relationTargetId"
    />

    <PhotoCropper
      v-model="cropVisible"
      :src="cropSrc"
      title="裁剪阶段照片（3:4）"
      @confirm="applyPhotoCrop"
    />

    <template #footer>
      <el-button round @click="visible = false">取消</el-button>
      <el-button type="primary" round @click="handleSubmit">保存</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.character-form {
  max-height: 64vh;
  padding-right: 8px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #d7dde7 transparent;
}

.character-form::-webkit-scrollbar {
  width: 6px;
}

.character-form::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: #d7dde7;
}

.trait-hint {
  margin: -6px 0 16px;
  font-size: 12px;
  line-height: 1.6;
  color: #a8b0bd;
}

.name-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.name-field :deep(.el-input) {
  flex: 1;
}

.name-dot {
  font-weight: 700;
  color: var(--sa-accent-muted);
}

.name-preview {
  width: 100%;
  margin: 6px 0 0;
  font-size: 12px;
  color: #a8b0bd;
}

.relation-field {
  width: 100%;
}

.relation-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.relation-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  font-size: 13px;
  background: var(--sa-hero-bg-start);
  border: 1px solid var(--sa-accent-border-soft);
  border-radius: 10px;
}

.relation-arrow {
  font-weight: 700;
  color: var(--sa-accent-muted);
}

.relation-name {
  font-weight: 600;
  color: var(--sa-heading);
}

.relation-label {
  color: var(--sa-accent);
}

.relation-actions {
  display: flex;
  gap: 2px;
  margin-left: auto;
}

.relation-empty {
  width: 100%;
  margin: 0;
  font-size: 12px;
  color: #a8b0bd;
}

.relation-add {
  display: flex;
  gap: 8px;
  width: 100%;
  margin-top: 8px;
}

.relation-target {
  flex: 1;
}

.relation-hint {
  width: 100%;
  margin: 6px 0 0;
  font-size: 12px;
  color: #a8b0bd;
}

.photo-field {
  display: flex;
  align-items: center;
  gap: 16px;
}

.photo-preview {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 105px;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border: 1px dashed #d9dfe7;
  border-radius: 12px;
  background: #f5f7fa;
}

.photo-preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-empty {
  font-size: 13px;
  color: #a8b0bd;
}

.photo-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.photo-hint {
  flex-basis: 100%;
  margin: 0;
  font-size: 12px;
  color: #a8b0bd;
}

.status-field {
  display: flex;
  align-items: center;
  gap: 14px;
}

.status-hint {
  font-size: 12px;
  color: #a8b0bd;
}

.rank-field {
  display: flex;
  align-items: center;
  gap: 14px;
}

.rank-preview {
  font-size: 14px;
  font-weight: 600;
  color: var(--sa-accent);
}

.wish-field {
  display: flex;
  gap: 10px;
  width: 100%;
}

.wish-input {
  flex: 1;
}

.wish-toggle {
  flex: none;
  --el-button-text-color: var(--sa-accent-muted);
  --el-button-border-color: var(--sa-accent-border-soft);
  --el-button-hover-text-color: var(--sa-accent);
  --el-button-hover-border-color: var(--sa-accent-border);
  --el-button-hover-bg-color: var(--sa-accent-surface);
}

.wish-check {
  display: inline-block;
  width: 14px;
  color: var(--sa-accent);
  font-weight: 700;
}

.wish-toggle.checked {
  --el-button-text-color: var(--sa-accent);
  --el-button-border-color: var(--sa-accent-border);
  --el-button-bg-color: var(--sa-accent-surface);
  --el-button-hover-text-color: var(--sa-accent-strong);
  --el-button-hover-border-color: var(--sa-accent-border-hover);
  --el-button-hover-bg-color: var(--sa-accent-tab-start);
}
</style>
