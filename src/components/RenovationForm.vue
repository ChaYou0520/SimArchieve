<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import imageCompression from 'browser-image-compression'
import RecentSelect from './RecentSelect.vue'
import { useFamilyStore } from '../stores/familyStore'
import { createCharacterByName } from '../utils/familyActions'

const props = defineProps({
  renovation: { type: Object, default: null },
  house: { type: Object, default: null },
})

const store = useFamilyStore()

const emit = defineEmits(['submit'])
const visible = defineModel({ type: Boolean, default: false })

const formatDateLabel = (date) =>
  `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`

const todayLabel = () => formatDateLabel(new Date())

const normalizeFloorPhotos = (photos, floors) => {
  const count = Math.max(1, Number(floors) || 1)
  const list = Array.isArray(photos) ? photos : []
  return Array.from({ length: count }, (_, index) =>
    typeof list[index] === 'string' ? list[index] : '',
  )
}

const normalizeFloorLabels = (labels, floors) => {
  const count = Math.max(1, Number(floors) || 1)
  const list = Array.isArray(labels) ? labels : []
  return Array.from({ length: count }, (_, index) =>
    typeof list[index] === 'string' ? list[index].trim() : '',
  )
}

const floorLabel = (index) =>
  String(form.floorLabels[index] ?? '').trim() || `第${index + 1}层`

const parseLegacyLayout = (layout) => {
  const text = String(layout ?? '')
  const pick = (unit) => {
    const match = text.match(new RegExp(`(\\d+)\\s*${unit}`))
    return match ? Number(match[1]) : 0
  }
  return { bedrooms: pick('室'), livingRooms: pick('厅'), bathrooms: pick('卫') }
}

const form = reactive({
  name: '',
  record: '',
  bedrooms: 0,
  livingRooms: 0,
  bathrooms: 0,
  floors: 1,
  floorPhotos: [],
  floorLabels: [],
  memberIds: [],
  price: 0,
  date: '',
})

const floorSlots = computed(() =>
  Array.from(
    { length: Math.max(1, Number(form.floors) || 1) },
    (_, index) => index,
  ),
)

watch(
  () => form.floors,
  (value) => {
    const count = Math.max(1, Number(value) || 1)
    if (form.floorPhotos.length < count) {
      form.floorPhotos = [
        ...form.floorPhotos,
        ...Array(count - form.floorPhotos.length).fill(''),
      ]
    }
    if (form.floorLabels.length < count) {
      form.floorLabels = [
        ...form.floorLabels,
        ...Array(count - form.floorLabels.length).fill(''),
      ]
    }
  },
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
  form.memberIds = [...new Set([...(form.memberIds ?? []), character.id])]
}

const compressionOptions = {
  maxSizeMB: 0.5,
  maxWidthOrHeight: 800,
  initialQuality: 0.85,
  useWebWorker: true,
  fileType: 'image/jpeg',
}

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

const compressingFloor = ref(-1)

const handleFloorPhotoChange = async (uploadFile, index) => {
  const file = uploadFile?.raw
  if (!file) return
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  compressingFloor.value = index
  try {
    const compressed = await imageCompression(file, compressionOptions)
    const dataUrl = await blobToDataUrl(compressed)
    const photos = [...form.floorPhotos]
    while (photos.length <= index) photos.push('')
    photos[index] = dataUrl
    form.floorPhotos = photos
  } catch {
    ElMessage.error('图片压缩失败，请更换图片重试')
  } finally {
    compressingFloor.value = -1
  }
}

const removeFloorPhoto = (index) => {
  const photos = [...form.floorPhotos]
  photos[index] = ''
  form.floorPhotos = photos
}

const getDefaultMemberIds = (renovation) => {
  if (renovation) return [...(renovation.memberIds ?? [])]
  const house = props.house
  if (!house?.id) return []
  const list = Array.isArray(store.houseRenovations)
    ? store.houseRenovations
    : []
  const previous = list
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.parentAddressId === house.id)
    .sort(
      (a, b) =>
        (Number(b.item.createdAt) || 0) - (Number(a.item.createdAt) || 0) ||
        b.index - a.index,
    )
  for (const { item } of previous) {
    if (Array.isArray(item.memberIds) && item.memberIds.length) {
      return [...item.memberIds]
    }
  }
  return [...(house.memberIds ?? [])]
}

watch([visible, () => props.renovation], ([open, renovation]) => {
  if (!open) return
  const rawFloors = renovation?.floors
  const parsedFloors =
    typeof rawFloors === 'number' && Number.isFinite(rawFloors)
      ? rawFloors
      : Number(String(rawFloors ?? '').match(/\d+/)?.[0]) || 1
  const floors = Math.max(1, parsedFloors)
  const legacyLayout = parseLegacyLayout(renovation?.layout)
  const legacyPhotos = Array.isArray(renovation?.photos)
    ? renovation.photos.map((photo) => photo?.src || '')
    : []
  const sourcePhotos = Array.isArray(renovation?.floorPhotos)
    ? renovation.floorPhotos
    : legacyPhotos
  Object.assign(form, {
    name:
      renovation?.name ??
      props.house?.name ??
      props.house?.address ??
      renovation?.houseName ??
      '',
    record: renovation?.record ?? '',
    bedrooms:
      renovation?.bedrooms != null
        ? Number(renovation.bedrooms) || 0
        : legacyLayout.bedrooms,
    livingRooms:
      renovation?.livingRooms != null
        ? Number(renovation.livingRooms) || 0
        : legacyLayout.livingRooms,
    bathrooms:
      renovation?.bathrooms != null
        ? Number(renovation.bathrooms) || 0
        : legacyLayout.bathrooms,
    floors,
    floorPhotos: normalizeFloorPhotos(sourcePhotos, floors),
    floorLabels: normalizeFloorLabels(renovation?.floorLabels, floors),
    memberIds: getDefaultMemberIds(renovation),
    price: Number(renovation?.price) || 0,
    date: renovation?.date || todayLabel(),
  })
  compressingFloor.value = -1
})

const handleSubmit = () => {
  const floors = Math.max(1, Number(form.floors) || 1)
  const memberIds = [...form.memberIds]
  const memberNames = memberIds
    .map((id) => store.characters.find((c) => c.id === id)?.name)
    .filter(Boolean)
  const fallbackName =
    props.house?.name ||
    props.house?.address ||
    props.renovation?.houseName ||
    props.renovation?.address ||
    ''
  emit('submit', {
    id: props.renovation?.id,
    name: form.name.trim() || fallbackName,
    parentAddressId:
      props.renovation?.parentAddressId ?? props.house?.id ?? '',
    address: props.renovation?.address ?? props.house?.address ?? '',
    houseName: props.renovation?.houseName ?? props.house?.name ?? '',
    createdAt: props.renovation?.createdAt,
    record: form.record.trim(),
    bedrooms: Number(form.bedrooms) || 0,
    livingRooms: Number(form.livingRooms) || 0,
    bathrooms: Number(form.bathrooms) || 0,
    floors,
    floorPhotos: normalizeFloorPhotos(form.floorPhotos, floors),
    floorLabels: normalizeFloorLabels(form.floorLabels, floors),
    memberIds,
    memberNames,
    price: Number(form.price) || 0,
    date: form.date || todayLabel(),
  })
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="renovation ? '编辑装修记录' : '添加装修记录'"
    width="620px"
    align-center
    append-to-body
    style="max-height: 92vh; overflow-y: auto"
    :close-on-click-modal="false"
  >
    <el-form label-position="top" @submit.prevent>
      <el-form-item label="名称">
        <el-input
          v-model="form.name"
          placeholder="如：甜水圆环39号（装修后）"
          maxlength="40"
          show-word-limit
        />
      </el-form-item>

      <el-form-item label="装修记录">
        <el-input
          v-model="form.record"
          type="textarea"
          :rows="4"
          resize="none"
          maxlength="1000"
          show-word-limit
          placeholder="记录这次装修的内容，如：扩建二楼卧室、重新粉刷外墙"
        />
      </el-form-item>

      <el-form-item label="户型">
        <div class="rooms-field">
          <label class="room-item">
            <el-input-number
              v-model="form.bedrooms"
              :min="0"
              :max="20"
              controls-position="right"
            />
            <span>室</span>
          </label>
          <label class="room-item">
            <el-input-number
              v-model="form.livingRooms"
              :min="0"
              :max="20"
              controls-position="right"
            />
            <span>厅</span>
          </label>
          <label class="room-item">
            <el-input-number
              v-model="form.bathrooms"
              :min="0"
              :max="20"
              controls-position="right"
            />
            <span>卫</span>
          </label>
        </div>
      </el-form-item>

      <el-form-item label="层数">
        <div class="floors-field">
          <el-input-number
            v-model="form.floors"
            :min="1"
            :max="20"
            controls-position="right"
          />
          <span class="floors-unit">层</span>
        </div>
      </el-form-item>

      <el-form-item label="居住成员">
        <RecentSelect
          v-model="form.memberIds"
          :options="memberOptions"
          recent-key="renovation-members"
          multiple
          clearable
          creatable
          person-batch
          placeholder="选择居住在这里的成员，输入姓名可搜索，回车创建"
          @create="handleCreateMember"
        />
      </el-form-item>

      <el-form-item label="房屋价格">
        <div class="price-field">
          <el-input-number
            v-model="form.price"
            :min="0"
            :max="999999999"
            :step="1000"
            controls-position="right"
          />
          <span class="price-unit">模拟币</span>
        </div>
      </el-form-item>

      <el-form-item label="装修日期">
        <el-date-picker
          v-model="form.date"
          type="date"
          format="YYYY年M月D日"
          value-format="YYYY年M月D日"
          :clearable="false"
          placeholder="选择装修日期"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item label="分层照片">
        <div class="floor-photos">
          <div
            v-for="index in floorSlots"
            :key="index"
            class="floor-photo-item"
          >
            <el-input
              v-model="form.floorLabels[index]"
              size="small"
              maxlength="20"
              :placeholder="`第${index + 1}层`"
              :aria-label="`第${index + 1}层名称`"
              class="floor-photo-label"
            />
            <div class="floor-photo-frame">
              <img
                v-if="form.floorPhotos[index]"
                :src="form.floorPhotos[index]"
                :alt="`${floorLabel(index)}照片`"
              />
              <span v-else class="floor-photo-empty">暂无图片</span>
            </div>
            <div class="floor-photo-actions">
              <el-upload
                :auto-upload="false"
                :show-file-list="false"
                accept="image/*"
                :disabled="compressingFloor !== -1"
                :on-change="(file) => handleFloorPhotoChange(file, index)"
              >
                <el-button
                  size="small"
                  round
                  :loading="compressingFloor === index"
                  :disabled="
                    compressingFloor !== -1 && compressingFloor !== index
                  "
                >
                  {{ form.floorPhotos[index] ? '更换' : '上传' }}
                </el-button>
              </el-upload>
              <el-button
                v-if="form.floorPhotos[index]"
                size="small"
                round
                @click="removeFloorPhoto(index)"
              >
                移除
              </el-button>
            </div>
          </div>
        </div>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button round @click="visible = false">取消</el-button>
      <el-button
        type="primary"
        round
        :loading="compressingFloor !== -1"
        :disabled="compressingFloor !== -1"
        @click="handleSubmit"
      >
        保存
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.rooms-field {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  width: 100%;
}

.room-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #8a94a6;
}

.room-item :deep(.el-input-number) {
  width: 110px;
}

.floors-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.floors-field :deep(.el-input-number) {
  width: 130px;
}

.floors-unit {
  font-size: 13px;
  color: #8a94a6;
}

.price-field {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.price-field :deep(.el-input-number) {
  flex: 1;
}

.price-unit {
  font-size: 13px;
  color: #8a94a6;
}

.floor-photos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}

.floor-photo-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 1px solid #eef0f4;
  border-radius: 12px;
  background: #fafbfd;
}

.floor-photo-label :deep(.el-input__inner) {
  font-weight: 600;
  color: #5b6577;
}

.floor-photo-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 10px;
  background: #f5f7fa;
}

.floor-photo-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.floor-photo-empty {
  font-size: 12px;
  color: #a8b0bd;
}

.floor-photo-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.floor-photo-actions :deep(.el-upload) {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}

.floor-photo-actions :deep(.el-button) {
  margin-left: 0;
}
</style>
