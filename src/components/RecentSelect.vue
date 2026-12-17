<script setup>
import { computed, ref } from 'vue'
import { useFamilyStore } from '../stores/familyStore'
import { getDirectRelativeIds, getSurname } from '../utils/relations'
import { RECENT_LIMIT, readRecentIds, rememberRecentIds } from '../utils/recentOptions'

const props = defineProps({
  modelValue: { type: [String, Number, Array], default: '' },
  options: { type: Array, default: () => [] },
  recentKey: { type: String, required: true },
  multiple: { type: Boolean, default: false },
  clearable: { type: Boolean, default: true },
  placeholder: { type: String, default: '选择或输入搜索' },
  creatable: { type: Boolean, default: false },
  createLabel: { type: String, default: '创建人物' },
  personBatch: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'change', 'create'])

const CREATE_PREFIX = '__create__:'
const CLAN_BATCH_PREFIX = '__clan__:'
const RELATIVE_BATCH_PREFIX = '__relatives__:'

const store = useFamilyStore()
const query = ref('')
const recentIds = ref(readRecentIds(props.recentKey))

const valueList = computed(() => {
  const value = props.modelValue
  if (Array.isArray(value)) return value
  return value === '' || value == null ? [] : [value]
})

const sameValue = (a, b) => String(a) === String(b)

const allCharacters = () =>
  Array.isArray(store.characters) ? store.characters : []
const allRelationships = () =>
  Array.isArray(store.relationships) ? store.relationships : []

const livingIdsOfSurname = (surname) =>
  allCharacters()
    .filter(
      (person) =>
        person && !person.deceased && getSurname(person) === surname,
    )
    .map((person) => person.id)

const isPersonQuery = computed(
  () => props.personBatch && props.multiple && query.value.trim().startsWith('@'),
)

const personQueryTerm = computed(() =>
  query.value.trim().slice(1).trim().toLowerCase(),
)

const relativeOptions = computed(() => {
  if (!isPersonQuery.value) return []
  const term = personQueryTerm.value
  if (!term) return []
  return allCharacters()
    .filter(
      (person) =>
        person && String(person.name ?? '').trim().toLowerCase() === term,
    )
    .map((person) => {
      const ids = getDirectRelativeIds(
        allCharacters(),
        person.id,
        allRelationships(),
      )
      return {
        value: `${RELATIVE_BATCH_PREFIX}${person.id}`,
        label: `全选「${person.name}」的直系亲属（${ids.length} 人）`,
        count: ids.length,
        isRelative: true,
      }
    })
    .filter((option) => option.count > 0)
})

const clanOptions = computed(() => {
  if (!isPersonQuery.value) return []
  const term = personQueryTerm.value
  if (!term) return []
  const bySurname = new Map()
  for (const person of allCharacters()) {
    if (!person || person.deceased) continue
    const surname = getSurname(person)
    if (!surname || !surname.toLowerCase().includes(term)) continue
    if (!bySurname.has(surname)) bySurname.set(surname, 0)
    bySurname.set(surname, bySurname.get(surname) + 1)
  }
  return [...bySurname.entries()].map(([surname, count]) => ({
    value: `${CLAN_BATCH_PREFIX}${surname}`,
    label: `全选「${surname}」家族存活成员（${count} 人）`,
    isClan: true,
  }))
})

const visibleOptions = computed(() => {
  const all = Array.isArray(props.options) ? props.options : []
  const selected = all.filter((option) =>
    valueList.value.some((value) => sameValue(value, option.value)),
  )
  const keyword = query.value.trim().toLowerCase()

  if (keyword && isPersonQuery.value) {
    return [...relativeOptions.value, ...clanOptions.value, ...selected]
  }

  if (keyword) {
    const matched = all.filter((option) =>
      String(option.label ?? '')
        .toLowerCase()
        .includes(keyword),
    )
    const exact = all.some(
      (option) => String(option.label ?? '').trim().toLowerCase() === keyword,
    )
    const createOption =
      props.creatable && !exact
        ? [
            {
              value: `${CREATE_PREFIX}${query.value.trim()}`,
              label: `${props.createLabel}「${query.value.trim()}」`,
              isCreate: true,
            },
          ]
        : []
    return [
      ...createOption,
      ...matched,
      ...selected.filter(
        (option) =>
          !matched.some((item) => sameValue(item.value, option.value)),
      ),
    ]
  }

  const recent = []
  for (const id of recentIds.value) {
    const found = all.find((option) => sameValue(option.value, id))
    if (found && !recent.some((item) => sameValue(item.value, found.value))) {
      recent.push(found)
    }
  }
  for (const option of all) {
    if (recent.length >= RECENT_LIMIT) break
    if (!recent.some((item) => sameValue(item.value, option.value))) {
      recent.push(option)
    }
  }
  for (const option of selected) {
    if (!recent.some((item) => sameValue(item.value, option.value))) {
      recent.push(option)
    }
  }
  return recent
})

const handleSearch = (keyword) => {
  query.value = keyword ?? ''
}

const handleVisibleChange = (open) => {
  if (!open) query.value = ''
}

const handleUpdate = (value) => {
  const incoming = Array.isArray(value)
    ? value
    : value === '' || value == null
      ? []
      : [value]
  const createdNames = []
  const batchIds = []
  let hasBatch = false
  const next = []
  for (const item of incoming) {
    const text = String(item ?? '')
    if (text.startsWith(CREATE_PREFIX)) {
      const name = text.slice(CREATE_PREFIX.length).trim()
      if (name) createdNames.push(name)
    } else if (text.startsWith(CLAN_BATCH_PREFIX)) {
      hasBatch = true
      const surname = text.slice(CLAN_BATCH_PREFIX.length)
      batchIds.push(...livingIdsOfSurname(surname))
    } else if (text.startsWith(RELATIVE_BATCH_PREFIX)) {
      hasBatch = true
      const targetId = text.slice(RELATIVE_BATCH_PREFIX.length)
      batchIds.push(
        ...getDirectRelativeIds(allCharacters(), targetId, allRelationships()),
      )
    } else {
      next.push(item)
    }
  }
  for (const id of batchIds) {
    if (!next.some((item) => sameValue(item, id))) next.push(id)
  }
  const nextValue = Array.isArray(value) ? next : next[0] ?? ''
  const previous = valueList.value
  const added = next.filter(
    (id) => !previous.some((oldValue) => sameValue(oldValue, id)),
  )
  if (added.length) {
    recentIds.value = rememberRecentIds(props.recentKey, added)
  }
  emit('update:modelValue', nextValue)
  emit('change', nextValue)
  for (const name of createdNames) emit('create', name)
  if (createdNames.length || hasBatch) query.value = ''
}
</script>

<template>
  <el-select
    :model-value="modelValue"
    filterable
    remote
    :remote-method="handleSearch"
    :default-first-option="creatable"
    :multiple="multiple"
    :clearable="clearable"
    :reserve-keyword="false"
    :placeholder="placeholder"
    class="recent-select"
    @update:model-value="handleUpdate"
    @visible-change="handleVisibleChange"
  >
    <el-option
      v-for="option in visibleOptions"
      :key="option.value"
      :label="option.label"
      :value="option.value"
      :class="{ 'recent-select-create': option.isCreate }"
    />
  </el-select>
</template>

<style scoped>
.recent-select {
  width: 100%;
}
</style>
