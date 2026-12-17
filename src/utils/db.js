import localforage from 'localforage'

export const db = localforage.createInstance({
  // 沿用原名以兼容已有本地存档，修改会导致用户数据丢失。
  name: 'SimArchiveDB',
  storeName: 'sim_archive',
})

/**
 * pinia-plugin-persistedstate 要求 storage 同步读写，而 localforage 是异步的。
 * 这里用内存缓存做同步层，启动时预热，写入时同步更新缓存并异步落盘。
 */
export function createAsyncStorage(instance = db) {
  const cache = new Map()

  const ready = instance.iterate((value, key) => {
    if (!cache.has(key)) cache.set(key, value)
  })

  return {
    ready,
    getItem: (key) => (cache.has(key) ? cache.get(key) : null),
    setItem: (key, value) => {
      cache.set(key, value)
      return instance.setItem(key, value)
    },
    removeItem: (key) => {
      cache.delete(key)
      return instance.removeItem(key)
    },
  }
}
