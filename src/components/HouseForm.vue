<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import imageCompression from 'browser-image-compression'
import RecentSelect from './RecentSelect.vue'
import { useFamilyStore } from '../stores/familyStore'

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
  memberIds: [],
  price: 0,
  photo: '',
})

const memberOptions = computed(() =>
  store.characters.map((member) => ({
    value: member.id,
    label: member.name,
  })),
)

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

watch([visible, () => props.house], ([open, house]) => {
  if (!open) return
  Object.assign(form, {
    address: house?.address ?? '',
    name: house?.name ?? '',
    bedrooms: Number(house?.bedrooms) || 0,
    livingRooms: Number(house?.livingRooms) || 0,
    bathrooms: Number(house?.bathrooms) || 0,
    memberIds: [...(house?.memberIds ?? [])],
    price: Number(house?.price) || 0,
    photo: house?.photo ?? '',
  })
  formRef.value?.clearValidate()
})

const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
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

      <el-form-item label="居住成员">
        <RecentSelect
          v-model="form.memberIds"
          :options="memberOptions"
          recent-key="house-members"
          multiple
          clearable
          placeholder="选择居住在这里的成员，输入姓名可搜索"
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
</style>
