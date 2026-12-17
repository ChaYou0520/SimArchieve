<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useFamilyStore } from '../stores/familyStore'
import RecentSelect from './RecentSelect.vue'
import StoryEditor from './StoryEditor.vue'
import { createCharacterByName } from '../utils/familyActions'
import { readRecentIds, rememberRecentIds } from '../utils/recentOptions'
import {
  BIRTH_TAG,
  MOVE_TAG,
  RENOVATION_TAG,
  getStoryTimestamp,
} from '../utils/storyContent'

const props = defineProps({
  story: { type: Object, default: null },
  defaultGeneration: { type: Number, default: 1 },
})

const store = useFamilyStore()

const emit = defineEmits(['submit'])
const visible = defineModel({ type: Boolean, default: false })

const formRef = ref(null)

const form = reactive({
  generation: 1,
  timeLabel: '',
  title: '',
  content: '',
  tags: [],
  characterIds: [],
  houseAddress: '',
  houseName: '',
  renovationId: '',
})

const tagOptions = [
  BIRTH_TAG,
  '第一代',
  MOVE_TAG,
  RENOVATION_TAG,
  '成长',
  '事业',
  '家庭',
  '回忆',
  '爱情',
]

const isMoving = computed(() => form.tags.includes(MOVE_TAG))
const isRenovating = computed(() => form.tags.includes(RENOVATION_TAG))

const houseOptions = computed(() =>
  Array.isArray(store.houses) ? store.houses : [],
)

const renovationOptions = computed(() => {
  const list = Array.isArray(store.houseRenovations)
    ? store.houseRenovations
    : []
  return list.map((reno) => {
    const house = houseOptions.value.find(
      (item) => item.id === reno.parentAddressId,
    )
    const name =
      reno.name?.trim() ||
      reno.houseName ||
      house?.name ||
      reno.address ||
      house?.address ||
      '未命名装修'
    const address = reno.address || house?.address || ''
    const date = reno.date || ''
    return {
      value: reno.id,
      label: name,
      info: [address, date].filter(Boolean).join(' · '),
      name,
      address,
      date,
      houseId: reno.parentAddressId || house?.id || '',
    }
  })
})

const linkedRenovation = computed(
  () =>
    renovationOptions.value.find((item) => item.value === form.renovationId) ??
    null,
)

const memberOptions = computed(() =>
  store.characters.map((member) => ({
    value: member.id,
    label: member.name,
  })),
)

const handleCreateMember = (name) => {
  const character = createCharacterByName(store, name)
  if (!character) return
  form.characterIds = [
    ...new Set([...(form.characterIds ?? []), character.id]),
  ]
}

const recentHouseIds = ref(readRecentIds('story-house'))

const linkedHouse = computed(() => {
  const address = form.houseAddress.trim()
  if (!address) return null
  return houseOptions.value.find((house) => house.address?.trim() === address) ?? null
})

const toHouseSuggestion = (house) => ({
  value: house.address,
  name: house.name,
  id: house.id,
})

const fetchHouseSuggestions = (query, callback) => {
  const keyword = (query ?? '').trim()
  if (!keyword) {
    const recent = []
    for (const id of recentHouseIds.value) {
      const house = houseOptions.value.find((item) => item.id === id)
      if (house && !recent.includes(house)) recent.push(house)
    }
    for (const house of houseOptions.value) {
      if (recent.length >= 5) break
      if (!recent.includes(house)) recent.push(house)
    }
    callback(recent.map(toHouseSuggestion))
    return
  }
  callback(
    houseOptions.value
      .filter(
        (house) =>
          house.address?.includes(keyword) || house.name?.includes(keyword),
      )
      .map(toHouseSuggestion),
  )
}

const handleHouseSelect = (item) => {
  form.houseAddress = item.value ?? ''
  form.houseName = item.name ?? ''
  if (item.id) {
    recentHouseIds.value = rememberRecentIds('story-house', item.id)
  }
}

const syncLinkedHouseName = () => {
  if (linkedHouse.value?.id) {
    recentHouseIds.value = rememberRecentIds(
      'story-house',
      linkedHouse.value.id,
    )
  }
  if (!form.houseName.trim() && linkedHouse.value?.name) {
    form.houseName = linkedHouse.value.name
  }
}

const contentValidator = (rule, value, callback) => {
  const text = String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim()
  if (!text) callback(new Error('请输入故事内容'))
  else callback()
}

const moveFieldValidator = (message) => (rule, value, callback) => {
  if (isMoving.value && !String(value ?? '').trim()) {
    callback(new Error(message))
    return
  }
  callback()
}

const renovationFieldValidator = (rule, value, callback) => {
  if (isRenovating.value && !String(value ?? '').trim()) {
    callback(new Error('请选择装修后的房子'))
    return
  }
  callback()
}

const rules = {
  timeLabel: [{ required: true, message: '请输入时间标签', trigger: 'blur' }],
  content: [{ validator: contentValidator, trigger: 'change' }],
  houseAddress: [
    { validator: moveFieldValidator('请输入迁居地址'), trigger: 'blur' },
  ],
  houseName: [
    { validator: moveFieldValidator('请输入房子名称'), trigger: 'blur' },
  ],
  renovationId: [
    { validator: renovationFieldValidator, trigger: 'change' },
  ],
}

watch(
  [visible, () => props.story],
  ([open, story]) => {
    if (!open) return
    const generation = story?.generation ?? props.defaultGeneration ?? 1
    const linked = story?.houseId
      ? houseOptions.value.find((house) => house.id === story.houseId)
      : null
    Object.assign(form, {
      generation,
      timeLabel: story?.timeLabel ?? `第${generation}代：`,
      title: story?.title ?? '',
      content: story?.content ?? '',
      tags: [...(story?.tags ?? [])],
      characterIds: [...(story?.characterIds ?? [])],
      houseAddress: story?.houseAddress ?? linked?.address ?? '',
      houseName: story?.houseName ?? linked?.name ?? '',
      renovationId: story?.renovationId ?? '',
    })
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

  // 编辑旧节点时沿用其原有时间；没有时间戳的旧数据也不补新时间，
  // 避免排序键变化导致节点在故事记录里跳到最上方。
  const createdAt = props.story
    ? getStoryTimestamp(props.story) ?? undefined
    : Date.now()
  const generation = Number(form.generation) || 1
  const tags = [...form.tags]
  const characterIds = [...form.characterIds]
  let houseId = ''
  let houseAddress = ''
  let houseName = ''
  let renovationId = ''
  let renovationName = ''
  let renovationAddress = ''
  let renovationHouseId = ''
  let renovationDate = ''

  if (isMoving.value) {
    houseAddress = form.houseAddress.trim()
    houseName = form.houseName.trim()
    const existing = houseOptions.value.find(
      (house) => house.address?.trim() === houseAddress,
    )
    if (existing) {
      houseId = existing.id
      if (houseName && existing.name !== houseName) existing.name = houseName
      existing.memberIds = [
        ...new Set([...(existing.memberIds ?? []), ...characterIds]),
      ]
    } else {
      if (!Array.isArray(store.houses)) store.houses = []
      const houseCreatedAt = createdAt ?? Date.now()
      const house = {
        id: `house-${houseCreatedAt}-${Math.random().toString(36).slice(2, 8)}`,
        address: houseAddress,
        name: houseName,
        bedrooms: 0,
        livingRooms: 0,
        bathrooms: 0,
        memberIds: [...characterIds],
        price: 0,
        photo: '',
        period: `第${generation}代`,
        createdAt: houseCreatedAt,
      }
      store.houses.push(house)
      houseId = house.id
    }
  }

  if (isRenovating.value) {
    const linked = linkedRenovation.value
    if (linked) {
      renovationId = linked.value
      renovationName = linked.name
      renovationAddress = linked.address
      renovationHouseId = linked.houseId
      renovationDate = linked.date
    } else if (props.story?.renovationId === form.renovationId) {
      renovationId = form.renovationId
      renovationName = props.story?.renovationName ?? ''
      renovationAddress = props.story?.renovationAddress ?? ''
      renovationHouseId = props.story?.renovationHouseId ?? ''
      renovationDate = props.story?.renovationDate ?? ''
    }
  }

  emit('submit', {
    ...props.story,
    id:
      props.story?.id ??
      `story-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    generation,
    timeLabel: form.timeLabel.trim(),
    title: form.title.trim(),
    content: form.content,
    tags,
    characterIds,
    houseId,
    houseAddress,
    houseName,
    renovationId,
    renovationName,
    renovationAddress,
    renovationHouseId,
    renovationDate,
    createdAt,
  })
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="story ? '编辑故事节点' : '新增故事节点'"
    width="680px"
    align-center
    style="max-height: 92vh; overflow-y: auto"
    :close-on-click-modal="false"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="所属代数">
            <el-input-number
              v-model="form.generation"
              :min="1"
              :max="99"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="16">
          <el-form-item label="时间标签" prop="timeLabel">
            <el-input
              v-model="form.timeLabel"
              placeholder="如：第一代：初来乍到"
              maxlength="30"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="标题">
        <el-input
          v-model="form.title"
          placeholder="给这段故事起一个标题"
          maxlength="40"
          show-word-limit
        />
      </el-form-item>

      <el-form-item label="故事内容" prop="content">
        <StoryEditor v-if="visible" v-model="form.content" />
      </el-form-item>

      <el-form-item label="标签">
        <el-select
          v-model="form.tags"
          multiple
          filterable
          allow-create
          default-first-option
          placeholder="选择或输入标签"
          style="width: 100%"
        >
          <el-option
            v-for="tag in tagOptions"
            :key="tag"
            :label="tag"
            :value="tag"
          />
        </el-select>
        <p class="member-hint">
          给新生儿的故事加上「出生」标签，族谱会按记录时间自动校正兄弟姐妹与表亲、堂亲的长幼顺序。
        </p>
      </el-form-item>

      <template v-if="isMoving">
        <el-form-item label="迁居地址" prop="houseAddress">
          <el-autocomplete
            v-model="form.houseAddress"
            :fetch-suggestions="fetchHouseSuggestions"
            placeholder="输入新地址，或选择已记录的住址"
            clearable
            :trigger-on-focus="true"
            style="width: 100%"
            @select="handleHouseSelect"
            @blur="syncLinkedHouseName"
          />
          <p class="member-hint">
            {{
              linkedHouse
                ? `已关联住址记录：${linkedHouse.name}（${linkedHouse.address}）`
                : '保存后会自动与住址记录相连；新地址也会加入住址页面。'
            }}
          </p>
        </el-form-item>

        <el-form-item label="房子名称" prop="houseName">
          <el-input
            v-model="form.houseName"
            placeholder="如：湖畔小屋"
            maxlength="30"
          />
        </el-form-item>
      </template>

      <template v-if="isRenovating">
        <el-form-item label="装修后的房子" prop="renovationId">
          <el-select
            v-model="form.renovationId"
            filterable
            clearable
            :disabled="!renovationOptions.length"
            placeholder="选择一条装修记录"
            style="width: 100%"
          >
            <el-option
              v-for="item in renovationOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            >
              <div class="reno-option">
                <span class="reno-option-name">{{ item.label }}</span>
                <span v-if="item.info" class="reno-option-info">
                  {{ item.info }}
                </span>
              </div>
            </el-option>
          </el-select>
          <p class="member-hint">
            {{
              linkedRenovation
                ? `已关联装修后的房子：${linkedRenovation.name}${
                    linkedRenovation.address
                      ? `（${linkedRenovation.address}）`
                      : ''
                  }`
                : renovationOptions.length
                  ? '选择一条装修记录，把这段故事与装修后的房子连接起来。'
                  : '还没有装修记录，请先在住址页面为住址添加装修记录。'
            }}
          </p>
        </el-form-item>
      </template>

      <el-form-item label="相关成员">
        <RecentSelect
          v-model="form.characterIds"
          :options="memberOptions"
          recent-key="story-members"
          multiple
          clearable
          creatable
          person-batch
          placeholder="选择与这段故事相关的成员，输入姓名可搜索"
          @create="handleCreateMember"
        />
        <p class="member-hint">
          关联后，该故事会同步显示在这些成员的个人日志中。<br>输入不存在的姓名（如 小明·莫里 ），回车可直接创建人物。<br>输入@姓，可选择该姓氏下所有在世的成员。<br>输入@姓名，可选择该角色所有在世的直系亲属（包括配偶、父母、子女及祖辈、孙辈） 
        </p>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button round @click="visible = false">取消</el-button>
      <el-button type="primary" round @click="handleSubmit">保存</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.member-hint {
  width: 100%;
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: #a8b0bd;
}

.reno-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.reno-option-info {
  font-size: 12px;
  color: #a8b0bd;
}
</style>
