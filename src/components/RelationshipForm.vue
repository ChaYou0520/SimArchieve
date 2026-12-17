<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFamilyStore } from '../stores/familyStore'
import { getFamilyMemberIds } from '../utils/familyTreeLayout'
import {
  RELATION_TYPE_GROUPS,
  findRelationship,
  getParentIds,
  getRelationLabel,
  hasOtherCreator,
  isDirectedRelation,
  isRobot,
  relationTypeForDirection,
} from '../utils/relations'
import { getBirthTimes } from '../utils/storyContent'

const props = defineProps({
  fromId: { type: String, default: '' },
  toId: { type: String, default: '' },
})

const visible = defineModel({ type: Boolean, default: false })
const store = useFamilyStore()

const type = ref('')
const customLabel = ref('')

const fromCharacter = computed(() =>
  store.characters.find((item) => item.id === props.fromId),
)
const toCharacter = computed(() =>
  store.characters.find((item) => item.id === props.toId),
)
const relationships = computed(() =>
  Array.isArray(store.relationships) ? store.relationships : [],
)
const birthTimes = computed(() => getBirthTimes(store.stories ?? []))
const familyMemberIds = computed(() =>
  getFamilyMemberIds(store.characters, relationships.value, store.siteConfig),
)
const relationTypeGroups = computed(() => {
  const hasRobot = isRobot(fromCharacter.value) || isRobot(toCharacter.value)
  return RELATION_TYPE_GROUPS.filter(
    (group) => !group.plumbotOnly || hasRobot,
  )
})

const existing = computed(() => {
  const found = findRelationship(relationships.value, props.fromId, props.toId)
  // A reverse crush belongs to the other person, so it is not this direction's relation.
  if (found?.reversed && isDirectedRelation(found.edge.type)) return null
  return found
})
const currentLabel = computed(() =>
  fromCharacter.value && toCharacter.value
    ? getRelationLabel(
        store.characters,
        props.fromId,
        props.toId,
        relationships.value,
        birthTimes.value,
        familyMemberIds.value,
      )
    : '',
)

watch(visible, (open) => {
  if (!open) return
  const found = existing.value
  type.value = found
    ? relationTypeForDirection(found.edge, found.reversed, store.characters)
    : ''
  customLabel.value = found && !found.reversed ? found.edge.label ?? '' : ''
})

const isSameDirection = (relation) =>
  relation.fromId === props.fromId && relation.toId === props.toId
const isSamePair = (relation) =>
  isSameDirection(relation) ||
  (relation.fromId === props.toId && relation.toId === props.fromId)
// Directed edges only occupy their own direction; mutual edges still replace both.
const replacesEdge = (relation) =>
  isDirectedRelation(relation.type)
    ? isSameDirection(relation)
    : isSamePair(relation)

const syncParentLinks = (relationType) => {
  const from = fromCharacter.value
  const to = toCharacter.value
  if (!from || !to) return

  const addParent = (child, parent) => {
    if (!child || !parent || child.id === parent.id) return
    const parentIds = getParentIds(child)
    if (parentIds.includes(parent.id)) return
    child.parentIds = [...parentIds, parent.id]
    child.parentId = child.parentIds[0] ?? null
  }

  if (relationType === 'father' || relationType === 'mother') {
    addParent(from, to)
  } else if (relationType === 'son' || relationType === 'daughter') {
    addParent(to, from)
  } else if (
    ['olderBrother', 'youngerBrother', 'olderSister', 'youngerSister'].includes(
      relationType,
    )
  ) {
    const fromParents = getParentIds(from)
    const toParents = getParentIds(to)
    if (
      fromParents.length &&
      !toParents.some((id) => fromParents.includes(id))
    ) {
      to.parentIds = [...toParents, ...fromParents]
      to.parentId = to.parentIds[0] ?? null
    } else if (
      toParents.length &&
      !fromParents.some((id) => toParents.includes(id))
    ) {
      from.parentIds = [...fromParents, ...toParents]
      from.parentId = from.parentIds[0] ?? null
    }
  }
}

const saveRelationship = () => {
  if (!fromCharacter.value || !toCharacter.value || !type.value) return
  if (
    hasOtherCreator(
      relationships.value,
      type.value,
      props.fromId,
      props.toId,
    )
  ) {
    ElMessage.warning('该创造物已有创造者，一个创造物只能有一个创造者')
    return
  }
  const rest = relationships.value.filter((relation) => !replacesEdge(relation))
  const label = customLabel.value.trim()
  store.relationships = [
    ...rest,
    {
      id: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fromId: props.fromId,
      toId: props.toId,
      type: type.value,
      ...(label ? { label } : {}),
    },
  ]
  syncParentLinks(type.value)
  ElMessage.success('关系已保存')
  visible.value = false
}

const clearRelationship = () => {
  store.relationships = relationships.value.filter(
    (relation) => !replacesEdge(relation),
  )
  ElMessage.success('关系已清除')
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    title="编辑关系"
    width="440px"
    align-center
    append-to-body
    :close-on-click-modal="false"
  >
    <div class="relation-pair">
      <el-tag round effect="plain">{{ fromCharacter?.name }}</el-tag>
      <span class="pair-arrow">→</span>
      <el-tag round effect="plain" class="pair-target">
        {{ toCharacter?.name }}
      </el-tag>
    </div>

    <el-form label-position="top">
      <el-form-item label="关系">
        <el-select
          v-model="type"
          filterable
          clearable
          placeholder="选择关系类型"
          style="width: 100%"
        >
          <el-option-group
            v-for="group in relationTypeGroups"
            :key="group.label"
            :label="group.label"
          >
            <el-option
              v-for="option in group.options"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-option-group>
        </el-select>
      </el-form-item>

      <el-form-item label="自定义称谓">
        <el-input
          v-model="customLabel"
          maxlength="12"
          show-word-limit
          clearable
          placeholder="可选，如：大姐夫、二婶、四姑"
          @keyup.enter="saveRelationship"
        />
      </el-form-item>
    </el-form>

    <p v-if="existing" class="existing-hint">
      当前：{{ fromCharacter?.name }} 视 {{ toCharacter?.name }} 为「{{
        currentLabel || '已记录关系'
      }}」
    </p>
    <p
      v-if="
        fromCharacter &&
        toCharacter &&
        (!fromCharacter.gender || !toCharacter.gender)
      "
      class="gender-hint"
    >
      双方性别未记录，称谓可能不准确，请先在人物资料中补全性别。
    </p>
    <p class="relation-hint">
      称谓会根据排行和性别自动计算，也可用自定义称谓覆盖；选择爸爸、妈妈等会同步父母关系。
    </p>

    <template #footer>
      <div class="relation-footer">
        <el-button
          v-if="existing"
          type="danger"
          plain
          round
          @click="clearRelationship"
        >
          清除关系
        </el-button>
        <div class="footer-main">
          <el-button round @click="visible = false">取消</el-button>
          <el-button type="primary" round :disabled="!type" @click="saveRelationship">
            保存
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.relation-pair {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.pair-arrow {
  color: var(--sa-accent-muted);
  font-weight: 700;
}

.pair-target {
  --el-tag-text-color: var(--sa-accent);
  --el-tag-border-color: var(--sa-accent-border);
  background: var(--sa-accent-surface);
}

.existing-hint {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--sa-accent);
}

.gender-hint {
  margin: 0 0 8px;
  font-size: 12px;
  color: #c26a3d;
}

.relation-hint {
  margin: 0;
  font-size: 12px;
  color: #a8b0bd;
}

.relation-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.footer-main {
  display: flex;
  gap: 10px;
  margin-left: auto;
}
</style>
