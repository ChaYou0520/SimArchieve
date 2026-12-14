<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import HouseForm from '../components/HouseForm.vue'
import RecentSelect from '../components/RecentSelect.vue'
import { useFamilyStore } from '../stores/familyStore'
import {
  assignHouseSequence,
  getHouseTimestamp,
  getOrderedHouses,
  normalizeHouseSequence,
} from '../utils/houseSequence'

const store = useFamilyStore()

const showForm = ref(false)
const editingHouse = ref(null)

const houses = computed(() =>
  getOrderedHouses(store.houses).slice().reverse(),
)

const sequenceMap = computed(
  () => new Map(houses.value.map((house, index) => [house.id, index + 1])),
)
const sequenceOf = (house) => sequenceMap.value.get(house.id) ?? 0

onMounted(() => {
  normalizeHouseSequence(store.houses)
})

const houseMembers = (house) => {
  const ids = Array.isArray(house?.memberIds) ? house.memberIds : []
  return ids
    .map((id) => store.characters.find((character) => character.id === id))
    .filter(Boolean)
}

const formatPrice = (price) => `¥ ${Number(price || 0).toLocaleString('zh-CN')}`

const formatDate = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

const roomSummary = (house) => {
  const parts = []
  if (Number(house.bedrooms) > 0) parts.push(`${house.bedrooms}室`)
  if (Number(house.livingRooms) > 0) parts.push(`${house.livingRooms}厅`)
  if (Number(house.bathrooms) > 0) parts.push(`${house.bathrooms}卫`)
  return parts.join(' ')
}

const openCreate = () => {
  editingHouse.value = null
  showForm.value = true
}

const openEdit = (house) => {
  editingHouse.value = house
  showForm.value = true
}

const saveHouse = (house) => {
  const index = store.houses.findIndex((item) => item.id === house.id)
  if (index === -1) store.houses.push(house)
  else store.houses.splice(index, 1, house)
  normalizeHouseSequence(store.houses)

  for (const story of store.stories) {
    if (story.houseId !== house.id) continue
    story.houseAddress = house.address
    story.houseName = house.name
  }

  ElMessage.success(index === -1 ? '住址已添加' : '住址已更新')
  editingHouse.value = null
}

const removeHouse = async (house) => {
  try {
    await ElMessageBox.confirm(
      `确定删除住址「${house.name || house.address}」吗？`,
      '删除住址',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  const index = store.houses.findIndex((item) => item.id === house.id)
  if (index === -1) return
  store.houses.splice(index, 1)
  normalizeHouseSequence(store.houses)
  for (const story of store.stories) {
    if (story.houseId === house.id) story.houseId = ''
  }
  ElMessage.success('住址已删除')
}

const showOrderForm = ref(false)
const orderDraft = reactive({
  houseId: '',
  targetId: '',
  position: 'below',
})

const houseLabel = (house) =>
  house?.name || house?.address || '未命名住址'

const orderOptions = computed(() =>
  houses.value.map((house, index) => ({
    house,
    sequence: index + 1,
  })),
)

const orderSourceOptions = computed(() =>
  orderOptions.value.map((option) => ({
    value: option.house.id,
    label: `#${option.sequence} · ${houseLabel(option.house)}`,
  })),
)

const orderTargets = computed(() =>
  orderOptions.value.filter(
    (option) => option.house.id !== orderDraft.houseId,
  ),
)

const orderTargetOptions = computed(() =>
  orderTargets.value.map((option) => ({
    value: option.house.id,
    label: `#${option.sequence} · ${houseLabel(option.house)}`,
  })),
)

const canMoveHouse = computed(
  () =>
    Boolean(orderDraft.houseId) &&
    Boolean(orderDraft.targetId) &&
    orderDraft.houseId !== orderDraft.targetId,
)

const openOrderForm = () => {
  const options = orderOptions.value
  orderDraft.houseId = options[0]?.house.id ?? ''
  orderDraft.targetId =
    options.find((option) => option.house.id !== orderDraft.houseId)?.house
      .id ?? ''
  orderDraft.position = 'below'
  showOrderForm.value = true
}

watch(
  () => orderDraft.houseId,
  (houseId) => {
    if (orderDraft.targetId === houseId) {
      orderDraft.targetId =
        orderOptions.value.find(
          (option) => option.house.id !== houseId,
        )?.house.id ?? ''
    }
  },
)

const moveHouse = () => {
  if (!canMoveHouse.value) return
  const display = houses.value.slice()
  const sourceIndex = display.findIndex(
    (house) => house.id === orderDraft.houseId,
  )
  if (sourceIndex === -1) return
  const movedHouse = display[sourceIndex]
  display.splice(sourceIndex, 1)
  const targetIndex = display.findIndex(
    (house) => house.id === orderDraft.targetId,
  )
  if (targetIndex === -1) return

  const insertIndex =
    orderDraft.position === 'above' ? targetIndex : targetIndex + 1
  display.splice(insertIndex, 0, movedHouse)
  assignHouseSequence(display.slice().reverse())
  showOrderForm.value = false
  ElMessage.success(
    `已将「${houseLabel(movedHouse)}」移动到第 ${insertIndex + 1} 处`,
  )
}
</script>

<template>
  <div class="houses-page">
    <header class="page-head">
      <div class="page-head-text">
        <h1 class="page-title">住址记录</h1>
        <p class="page-subtitle">
          按时间从新到旧回顾家族住址的变迁 · 可手动调整顺序
        </p>
      </div>
      <div class="head-actions">
        <span class="house-total">共 {{ houses.length }} 处住址</span>
        <el-button
          plain
          round
          :disabled="houses.length < 2"
          @click="openOrderForm"
        >
          调整顺序
        </el-button>
        <el-button type="primary" plain round @click="openCreate">
          添加新住址
        </el-button>
      </div>
    </header>

    <el-empty
      v-if="!houses.length"
      description="还没有住址记录，点击「添加新住址」开始记录"
      :image-size="100"
    />

    <el-timeline v-else class="house-timeline">
      <el-timeline-item
        v-for="house in houses"
        :key="house.id"
        :timestamp="formatDate(getHouseTimestamp(house)) || house.period || '既往住址'"
        placement="top"
        color="var(--sa-accent-gradient-start)"
      >
        <div class="house-record">
          <div class="house-photo">
            <img
              v-if="house.photo"
              :src="house.photo"
              :alt="`${house.name || house.address}的房屋图片`"
            />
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
                <span
                  class="house-seq"
                  :title="`第 ${sequenceOf(house)} 处住址`"
                >
                  #{{ sequenceOf(house) }}
                </span>
                <h3 class="house-name">
                  {{ house.name || '未命名住址' }}
                </h3>
              </div>
              <div class="house-head-meta">
                <span v-if="house.period" class="house-period">
                  {{ house.period }}
                </span>
                <el-button
                  link
                  size="small"
                  class="house-edit"
                  @click="openEdit(house)"
                >
                  编辑
                </el-button>
                <el-button
                  link
                  size="small"
                  class="house-delete"
                  @click="removeHouse(house)"
                >
                  删除
                </el-button>
              </div>
            </div>

            <p class="house-address">
              {{ house.address || '未填写地址' }}
            </p>

            <p v-if="roomSummary(house)" class="house-rooms">
              {{ roomSummary(house) }}
            </p>

            <div class="house-value">
              <span class="house-value-label">总价值</span>
              <strong class="house-value-number">
                {{ formatPrice(house.price) }}
              </strong>
            </div>

            <div v-if="houseMembers(house).length" class="house-members">
              <span class="house-members-label">居住成员</span>
              <el-tag
                v-for="member in houseMembers(house)"
                :key="member.id"
                size="small"
                effect="plain"
                round
              >
                {{ member.name }}
              </el-tag>
            </div>
          </div>
        </div>
      </el-timeline-item>
    </el-timeline>

    <el-dialog
      v-model="showOrderForm"
      title="调整住址顺序"
      width="600px"
      align-center
      :close-on-click-modal="false"
    >
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="要移动的住址">
          <RecentSelect
            v-model="orderDraft.houseId"
            :options="orderSourceOptions"
            recent-key="house-order"
            placeholder="选择要移动的住址，输入名称或序号可搜索"
          />
        </el-form-item>

        <el-form-item label="插入位置">
          <div class="order-position">
            <span>第</span>
            <RecentSelect
              v-model="orderDraft.targetId"
              :options="orderTargetOptions"
              recent-key="house-order"
              placeholder="选择目标序号"
              style="width: 240px"
            />
            <span>处住址</span>
            <el-radio-group v-model="orderDraft.position">
              <el-radio-button value="above">上方</el-radio-button>
              <el-radio-button value="below">下方</el-radio-button>
            </el-radio-group>
          </div>
          <p class="order-hint">
            按页面从新到旧排序，第 1 处为最上方的住址。保存后重新连续编号。
          </p>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button round @click="showOrderForm = false">取消</el-button>
        <el-button
          type="primary"
          round
          :disabled="!canMoveHouse"
          @click="moveHouse"
        >
          保存顺序
        </el-button>
      </template>
    </el-dialog>

    <HouseForm v-model="showForm" :house="editingHouse" @submit="saveHouse" />
  </div>
</template>

<style scoped>
.houses-page {
  max-width: 960px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 4px 20px;
  border-bottom: 1px solid var(--sa-hero-border);
  margin-bottom: 26px;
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
  letter-spacing: 0.08em;
  color: var(--sa-accent-muted);
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.house-total {
  font-size: 13px;
  color: #a8b0bd;
}

.house-timeline {
  padding-left: 4px;
}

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

.house-photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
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

.house-period {
  flex: none;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--sa-accent-surface);
  font-size: 12px;
  color: var(--sa-accent-muted);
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
  margin-top: 16px;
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
  padding-top: 14px;
}

.house-members-label {
  font-size: 12px;
  color: #8a94a6;
}

.order-position {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  font-size: 14px;
  color: #5b6577;
}

.order-hint {
  width: 100%;
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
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
