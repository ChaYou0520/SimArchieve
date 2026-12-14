<script setup>
import { computed, ref } from 'vue'
import { RECENT_LIMIT, readRecentIds, rememberRecentIds } from '../utils/recentOptions'

const props = defineProps({
  modelValue: { type: [String, Number, Array], default: '' },
  options: { type: Array, default: () => [] },
  recentKey: { type: String, required: true },
  multiple: { type: Boolean, default: false },
  clearable: { type: Boolean, default: true },
  placeholder: { type: String, default: '选择或输入搜索' },
})

const emit = defineEmits(['update:modelValue', 'change'])

const query = ref('')
const recentIds = ref(readRecentIds(props.recentKey))

const valueList = computed(() => {
  const value = props.modelValue
  if (Array.isArray(value)) return value
  return value === '' || value == null ? [] : [value]
})

const sameValue = (a, b) => String(a) === String(b)

const visibleOptions = computed(() => {
  const all = Array.isArray(props.options) ? props.options : []
  const selected = all.filter((option) =>
    valueList.value.some((value) => sameValue(value, option.value)),
  )
  const keyword = query.value.trim().toLowerCase()

  if (keyword) {
    const matched = all.filter((option) =>
      String(option.label ?? '')
        .toLowerCase()
        .includes(keyword),
    )
    return [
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
  const next = Array.isArray(value) ? value : value === '' || value == null ? [] : [value]
  const previous = valueList.value
  const added = next.filter(
    (id) => !previous.some((oldValue) => sameValue(oldValue, id)),
  )
  if (added.length) {
    recentIds.value = rememberRecentIds(props.recentKey, added)
  }
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<template>
  <el-select
    :model-value="modelValue"
    filterable
    remote
    :remote-method="handleSearch"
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
    />
  </el-select>
</template>

<style scoped>
.recent-select {
  width: 100%;
}
</style>
