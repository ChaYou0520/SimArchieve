import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ command, mode }) => {
  const portable = command === 'build' && mode === 'portable'

  return {
    base: portable ? './' : '/',
    plugins: [vue(), ...(portable ? [viteSingleFile()] : [])],
    build: portable
      ? {
          assetsInlineLimit: 100000000,
          chunkSizeWarningLimit: 4096,
        }
      : {},
  }
})
