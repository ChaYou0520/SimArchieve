<script setup>
import { computed, ref } from 'vue'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'

const props = defineProps({
  src: { type: String, default: '' },
  title: { type: String, default: '裁剪照片' },
  aspectRatio: { type: Number, default: 3 / 4 },
  outputWidth: { type: Number, default: 600 },
  outputHeight: { type: Number, default: 800 },
})

const aspectLabel = computed(() =>
  props.aspectRatio === 1 ? '1:1' : '3:4',
)

const emit = defineEmits(['confirm'])
const visible = defineModel({ type: Boolean, default: false })

const imageRef = ref(null)
let cropper = null
let initializedSrc = ''

const destroyCropper = () => {
  if (cropper) {
    cropper.destroy()
    cropper = null
  }
  initializedSrc = ''
}

const initCropper = () => {
  if (!visible.value || !imageRef.value || !props.src) return
  if (cropper || initializedSrc === props.src) return
  cropper = new Cropper(imageRef.value, {
    aspectRatio: props.aspectRatio,
    viewMode: 1,
    dragMode: 'move',
    autoCropArea: 0.9,
    background: false,
    responsive: true,
    guides: true,
  })
  initializedSrc = props.src
}

const handleOpened = () => {
  if (imageRef.value?.complete) initCropper()
}

const handleClosed = () => {
  destroyCropper()
}

const handleConfirm = () => {
  if (!cropper) {
    emit('confirm', props.src)
    visible.value = false
    return
  }
  const canvas = cropper.getCroppedCanvas({
    width: props.outputWidth,
    height: props.outputHeight,
    imageSmoothingQuality: 'high',
  })
  emit('confirm', canvas.toDataURL('image/jpeg', 0.85))
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="title"
    width="640px"
    align-center
    append-to-body
    :close-on-click-modal="false"
    @opened="handleOpened"
    @closed="handleClosed"
  >
    <div class="cropper-stage">
      <img
        v-if="src"
        ref="imageRef"
        :src="src"
        alt="待裁剪图片"
        @load="initCropper"
      />
    </div>
    <p class="cropper-tip">
      拖动图片调整位置，滚轮缩放，裁剪框固定为 {{ aspectLabel }}。保存后自动压缩为
      {{ outputWidth }}×{{ outputHeight }}。
    </p>

    <template #footer>
      <el-button round @click="visible = false">取消</el-button>
      <el-button type="primary" round @click="handleConfirm">保存裁剪</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.cropper-stage {
  height: 420px;
  overflow: hidden;
  border-radius: 12px;
  background: #20242c;
}

.cropper-stage img {
  display: block;
  max-width: 100%;
}

.cropper-tip {
  margin: 12px 0 0;
  font-size: 12px;
  color: #8a94a6;
}
</style>
