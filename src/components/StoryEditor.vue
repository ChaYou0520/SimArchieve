<script setup>
import '@wangeditor/editor/dist/css/style.css'
import { onBeforeUnmount, shallowRef } from 'vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'

const model = defineModel({ type: String, default: '' })

const editorRef = shallowRef(null)

const toolbarConfig = {
  excludeKeys: ['group-image', 'group-video', 'fullScreen'],
}

const editorConfig = {
  placeholder: '记录这段时间发生的故事……输入 姓名 可以链接到人物档案',
}

const handleCreated = (editor) => {
  editorRef.value = editor
}

onBeforeUnmount(() => {
  const editor = editorRef.value
  if (editor) editor.destroy()
  editorRef.value = null
})
</script>

<template>
  <div class="story-editor">
    <Toolbar
      class="story-editor-toolbar"
      :editor="editorRef"
      :default-config="toolbarConfig"
      mode="default"
    />
    <Editor
      v-model="model"
      class="story-editor-body"
      :default-config="editorConfig"
      mode="default"
      @on-created="handleCreated"
    />
  </div>
</template>

<style scoped>
.story-editor {
  width: 100%;
  overflow: hidden;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  background: #fff;
}

.story-editor-toolbar {
  border-bottom: 1px solid #f0f2f5;
}

.story-editor-body {
  height: 160px !important;
  overflow-y: hidden;
}

.story-editor :deep(.w-e-text-container) {
  height: 100% !important;
}
</style>
