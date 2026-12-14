<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useFamilyStore } from '../stores/familyStore'
import { renderStoryHtml } from '../utils/storyContent'

const props = defineProps({
  content: { type: String, default: '' },
})

const store = useFamilyStore()
const router = useRouter()

const rendered = computed(() =>
  renderStoryHtml(props.content, store.characters),
)

const handleClick = (event) => {
  const link = event.target?.closest?.('a[data-character-id]')
  if (!link) return
  event.preventDefault()
  const id = link.dataset.characterId
  if (id) router.push(`/character/${id}`)
}
</script>

<template>
  <div class="story-rich" v-html="rendered" @click="handleClick" />
</template>

<style scoped>
.story-rich {
  line-height: 1.75;
  color: #5b6577;
  word-break: break-word;
}

.story-rich :deep(p) {
  margin: 0 0 0.6em;
}

.story-rich :deep(p:last-child) {
  margin-bottom: 0;
}

.story-rich :deep(blockquote) {
  margin: 0.6em 0;
  padding: 6px 12px;
  border-left: 3px solid var(--sa-accent-border);
  background: var(--sa-hero-bg-start);
  color: var(--sa-accent-muted);
}

.story-rich :deep(ul),
.story-rich :deep(ol) {
  margin: 0.4em 0;
  padding-left: 1.4em;
}

.story-rich :deep(a) {
  color: var(--sa-accent);
}

.story-rich :deep(a.story-mention) {
  padding: 0 2px;
  border-bottom: 1px dashed var(--sa-accent-border-hover);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.story-rich :deep(a.story-mention:hover) {
  background: var(--sa-accent-surface);
}

.story-rich :deep(img) {
  max-width: 100%;
  border-radius: 10px;
}
</style>
