<script setup>
import { computed, ref, watch } from 'vue'
import { useFamilyStore } from '../stores/familyStore'

const props = defineProps({
  renovation: { type: Object, required: true },
  house: { type: Object, default: null },
  number: { type: Number, default: 0 },
})

const emit = defineEmits(['edit', 'delete', 'renovate'])

const store = useFamilyStore()

const houseLabel = computed(() => {
  if (props.renovation.name?.trim()) return props.renovation.name.trim()
  if (props.house) {
    return props.house.name || props.house.address || '未命名住址'
  }
  return props.renovation.houseName || props.renovation.address || '未命名住址'
})

const houseAddress = computed(() => {
  if (props.house) return props.house.address || ''
  return props.renovation.address || ''
})

const recordText = computed(() => props.renovation.record || '')

const summary = computed(() => {
  const reno = props.renovation
  const parts = []
  if (Number(reno.bedrooms) > 0) parts.push(`${reno.bedrooms}室`)
  if (Number(reno.livingRooms) > 0) parts.push(`${reno.livingRooms}厅`)
  if (Number(reno.bathrooms) > 0) parts.push(`${reno.bathrooms}卫`)
  if (Number(reno.floors) > 0) parts.push(`${reno.floors}层`)
  if (parts.length) return parts.join(' ')
  const legacy = []
  const layout = String(reno.layout ?? '').trim()
  const rawFloors = String(reno.floors ?? '').trim()
  if (layout) legacy.push(layout)
  if (rawFloors) {
    legacy.push(/^\d+$/.test(rawFloors) ? `${rawFloors}层` : rawFloors)
  }
  return legacy.join(' ')
})

const priceLabel = computed(
  () => `¥ ${Number(props.renovation.price || 0).toLocaleString('zh-CN')}`,
)

const memberNames = computed(() => {
  const ids = Array.isArray(props.renovation.memberIds)
    ? props.renovation.memberIds
    : []
  const snapshot = Array.isArray(props.renovation.memberNames)
    ? props.renovation.memberNames
    : []
  if (!ids.length) return snapshot
  return ids
    .map(
      (id, index) =>
        store.characters.find((character) => character.id === id)?.name ||
        snapshot[index],
    )
    .filter(Boolean)
})

const photos = computed(() => {
  const reno = props.renovation
  const floorPhotos = Array.isArray(reno.floorPhotos)
    ? reno.floorPhotos
    : []
  const floorLabels = Array.isArray(reno.floorLabels)
    ? reno.floorLabels
    : []
  const labelOf = (index) => {
    const label = floorLabels[index]
    return typeof label === 'string' && label.trim()
      ? label.trim()
      : `第${index + 1}层`
  }
  const entries = floorPhotos
    .map((src, index) =>
      typeof src === 'string' && src
        ? { src, caption: labelOf(index) }
        : null,
    )
    .filter(Boolean)
  if (entries.length) return entries
  const legacy = Array.isArray(reno.photos) ? reno.photos : []
  return legacy
    .filter((photo) => photo && photo.src)
    .map((photo) => ({ src: photo.src, caption: photo.caption || '' }))
})

const activeIndex = ref(0)

watch(
  () => photos.value.length,
  (length) => {
    if (!length) activeIndex.value = 0
    else if (activeIndex.value >= length) activeIndex.value = length - 1
  },
)

const currentPhoto = computed(() => photos.value[activeIndex.value] ?? null)

const previewList = computed(() => photos.value.map((photo) => photo.src))

const stepPhoto = (delta) => {
  const length = photos.value.length
  if (length < 2) return
  activeIndex.value = (activeIndex.value + delta + length) % length
}

const dateLabel = computed(() => {
  const date = props.renovation.date
  if (date) return date
  const timestamp = Number(props.renovation.createdAt)
  if (!Number.isFinite(timestamp) || timestamp <= 0) return ''
  const value = new Date(timestamp)
  if (Number.isNaN(value.getTime())) return ''
  return `${value.getFullYear()}年${value.getMonth() + 1}月${value.getDate()}日`
})
</script>

<template>
  <div class="house-record reno-record">
    <div class="house-photo reno-photo-box">
      <template v-if="photos.length && currentPhoto">
        <el-image
          :src="currentPhoto.src"
          :alt="currentPhoto.caption || `${houseLabel}装修分层照片`"
          :preview-src-list="previewList"
          :initial-index="activeIndex"
          fit="cover"
          preview-teleported
          class="reno-main-image"
        />
        <template v-if="photos.length > 1">
          <button
            type="button"
            class="reno-photo-arrow prev"
            aria-label="上一张"
            @click.stop="stepPhoto(-1)"
          >
            ‹
          </button>
          <button
            type="button"
            class="reno-photo-arrow next"
            aria-label="下一张"
            @click.stop="stepPhoto(1)"
          >
            ›
          </button>
        </template>
        <span v-if="currentPhoto.caption" class="reno-photo-caption">
          {{ currentPhoto.caption }}
        </span>
        <span v-if="photos.length > 1" class="reno-photo-count">
          {{ activeIndex + 1 }} / {{ photos.length }}
        </span>
      </template>
      <div v-else class="house-photo-empty">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
          />
        </svg>
        <span>暂无图片</span>
      </div>
    </div>

    <div class="house-info">
      <div class="house-head">
        <div class="house-title-wrap">
          <span class="house-seq reno-seq">
            {{ number ? `装修 #${number}` : '装修记录' }}
          </span>
          <h3 class="house-name">{{ houseLabel }}</h3>
        </div>
        <div class="house-head-meta">
          <el-button
            link
            size="small"
            class="house-edit"
            @click="emit('renovate')"
          >
            装修
          </el-button>
          <el-button
            link
            size="small"
            class="house-edit"
            @click="emit('edit')"
          >
            编辑
          </el-button>
          <el-button
            link
            size="small"
            class="house-delete"
            @click="emit('delete')"
          >
            删除
          </el-button>
        </div>
      </div>

      <p v-if="houseAddress" class="house-address">{{ houseAddress }}</p>

      <p v-if="recordText" class="reno-record-text">{{ recordText }}</p>

      <p v-if="summary" class="house-rooms">{{ summary }}</p>

      <div class="house-value">
        <span class="house-value-label">总价值</span>
        <strong class="house-value-number">{{ priceLabel }}</strong>
      </div>

      <div v-if="memberNames.length" class="house-members">
        <span class="house-members-label">居住成员</span>
        <el-tag
          v-for="(name, index) in memberNames"
          :key="`${name}-${index}`"
          size="small"
          effect="plain"
          round
        >
          {{ name }}
        </el-tag>
      </div>

      <p v-if="dateLabel" class="reno-date-line">记录日期：{{ dateLabel }}</p>
    </div>
  </div>
</template>

<style scoped>
.house-record {
  display: flex;
  gap: 18px;
  padding: 14px;
  border: 1px solid #eef0f4;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 6px 18px rgba(31, 45, 61, 0.05);
}

.house-photo {
  flex: none;
  width: 220px;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 10px;
  background: #f5f7fa;
}

.reno-photo-box {
  position: relative;
}

.reno-main-image {
  display: block;
  width: 100%;
  height: 100%;
  cursor: pointer;
}

.reno-photo-arrow {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: rgba(31, 45, 61, 0.45);
  font-size: 18px;
  line-height: 1;
  color: #fff;
  cursor: pointer;
  transform: translateY(-50%);
  transition: background 0.2s ease;
}

.reno-photo-arrow:hover {
  background: rgba(31, 45, 61, 0.65);
}

.reno-photo-arrow.prev {
  left: 6px;
}

.reno-photo-arrow.next {
  right: 6px;
}

.reno-photo-caption {
  position: absolute;
  bottom: 6px;
  left: 6px;
  max-width: calc(100% - 56px);
  overflow: hidden;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(31, 45, 61, 0.55);
  font-size: 11px;
  line-height: 1.5;
  color: #fff;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reno-photo-count {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(31, 45, 61, 0.55);
  font-size: 11px;
  line-height: 1.5;
  color: #fff;
}

.house-photo-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #a8b0bd;
  font-size: 13px;
}

.house-photo-empty svg {
  width: 42px;
  height: 42px;
  fill: currentColor;
  opacity: 0.7;
}

.house-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 4px 2px;
}

.house-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.house-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.house-seq {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: 36px;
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

.reno-seq {
  font-size: 12px;
  font-weight: 600;
}

.house-name {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #3a4658;
}

.house-head-meta {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.house-edit {
  --el-button-text-color: var(--sa-accent);
  --el-button-hover-link-text-color: var(--sa-accent-strong);
  --el-button-active-text-color: var(--sa-accent-strong);
}

.house-delete {
  --el-button-text-color: #c45656;
  --el-button-hover-link-text-color: #a83c3c;
  --el-button-active-text-color: #a83c3c;
}

.house-address {
  margin: 8px 0 0;
  font-size: 13px;
  color: #8a94a6;
}

.reno-record-text {
  margin: 10px 0 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--sa-accent-surface);
  font-size: 13px;
  line-height: 1.6;
  color: #5b6577;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.house-rooms {
  display: inline-flex;
  align-self: flex-start;
  margin: 10px 0 0;
  padding: 3px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #f7f9fc;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #6b7d92;
}

.house-value {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 12px;
}

.house-value-label {
  font-size: 12px;
  color: #a8b0bd;
}

.house-value-number {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 20px;
  color: var(--sa-accent);
}

.house-members {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
}

.house-members-label {
  font-size: 12px;
  color: #8a94a6;
}

.reno-date-line {
  margin: 10px 0 0;
  font-size: 12px;
  color: #a8b0bd;
}

@media (max-width: 640px) {
  .house-record {
    flex-direction: column;
  }

  .house-photo {
    width: 100%;
  }
}
</style>
