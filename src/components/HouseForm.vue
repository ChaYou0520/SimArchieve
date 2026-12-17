<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import imageCompression from 'browser-image-compression'
import RecentSelect from './RecentSelect.vue'
import { useFamilyStore } from '../stores/familyStore'
import { createCharacterByName } from '../utils/familyActions'

const props = defineProps({
  house: { type: Object, default: null },
})

const store = useFamilyStore()

const emit = defineEmits(['submit'])
const visible = defineModel({ type: Boolean, default: false })

const formRef = ref(null)
const compressing = ref(false)

const form = reactive({
  address: '',
  name: '',
  bedrooms: 0,
  livingRooms: 0,
  bathrooms: 0,
  floors: 1,
  floorPhotos: [],
  floorLabels: [],
  memberIds: [],
  price: 0,
  photo: '',
})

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

const rules = {
  address: [
    { required: true, message: '请输入房屋地址', trigger: 'blur' },
  ],
  name: [{ required: true, message: '请输入房子名称', trigger: 'blur' }],
}

// 与人物照片保持一致：约 800px 长边、0.85 质量、不超过 0.5MB。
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

const handleImageChange = async (uploadFile) => {
  const file = uploadFile?.raw
  if (!file) return
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  compressing.value = true
  try {
    const compressed = await imageCompression(file, compressionOptions)
    form.photo = await blobToDataUrl(compressed)
  } catch {
    ElMessage.error('图片压缩失败，请更换图片重试')
  } finally {
    compressing.value = false
  }
}

const removePhoto = () => {
  form.photo = ''
}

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

watch([visible, () => props.house], ([open, house]) => {
  if (!open) return
  Object.assign(form, {
    address: house?.address ?? '',
    name: house?.name ?? '',
    bedrooms: Number(house?.bedrooms) || 0,
    livingRooms: Number(house?.livingRooms) || 0,
    bathrooms: Number(house?.bathrooms) || 0,
    floors: Math.max(1, Number(house?.floors) || 1),
    floorPhotos: normalizeFloorPhotos(house?.floorPhotos, house?.floors),
    floorLabels: normalizeFloorLabels(house?.floorLabels, house?.floors),
    memberIds: [...(house?.memberIds ?? [])],
    price: Number(house?.price) || 0,
    photo: house?.photo ?? '',
  })
  compressingFloor.value = -1
  formRef.value?.clearValidate()
})

const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  const floors = Math.max(1, Number(form.floors) || 1)
  const nextHouse = {
    ...props.house,
    id:
      props.house?.id ??
      `house-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    address: form.address.trim(),
    name: form.name.trim(),
    bedrooms: Number(form.bedrooms) || 0,
    livingRooms: Number(form.livingRooms) || 0,
    bathrooms: Number(form.bathrooms) || 0,
    floors,
    floorPhotos: normalizeFloorPhotos(form.floorPhotos, floors),
    floorLabels: normalizeFloorLabels(form.floorLabels, floors),
    memberIds: [...form.memberIds],
    price: Number(form.price) || 0,
    photo: form.photo,
    period: props.house?.period ?? `第${Number(store.siteConfig.generation) || 1}代`,
  }
  if (!props.house) nextHouse.createdAt = Date.now()
  emit('submit', nextHouse)
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="house ? '编辑住址' : '添加新住址'"
    width="620px"
    align-center
    append-to-body
    style="max-height: 92vh; overflow-y: auto"
    :close-on-click-modal="false"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="地址" prop="address">
        <el-input
          v-model="form.address"
          placeholder="如：湖畔路15号"
          maxlength="60"
          show-word-limit
        />
      </el-form-item>

      <el-form-item label="房子名称" prop="name">
        <el-input
          v-model="form.name"
          placeholder="如：莫里小屋"
          maxlength="30"
          show-word-limit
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
          recent-key="house-members"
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

      <el-form-item label="房屋图片">
        <div class="photo-field">
          <div class="photo-preview">
            <img v-if="form.photo" :src="form.photo" alt="房屋图片预览" />
            <div v-else class="photo-empty">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
                />
              </svg>
              <span>暂无图片</span>
            </div>
          </div>

          <div class="photo-actions">
            <el-upload
              :auto-upload="false"
              :show-file-list="false"
              accept="image/*"
              :disabled="compressing"
              :on-change="handleImageChange"
            >
              <el-button size="small" round :loading="compressing">
                {{ form.photo ? '更换图片' : '选择图片' }}
              </el-button>
            </el-upload>
            <el-button
              v-if="form.photo"
              size="small"
              round
              :disabled="compressing"
              @click="removePhoto"
            >
              移除
            </el-button>
            <p class="photo-hint">
              上传后自动压缩为最长边 800px、质量 0.85 的 Base64 图片。
            </p>
          </div>
        </div>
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
        :loading="compressing"
        :disabled="compressing"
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

.photo-field {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  width: 100%;
}

.photo-preview {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 220px;
  aspect-ratio: 4 / 3;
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
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #a8b0bd;
  font-size: 13px;
}

.photo-empty svg {
  width: 42px;
  height: 42px;
  fill: currentColor;
  opacity: 0.7;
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
  line-height: 1.6;
  color: #a8b0bd;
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
