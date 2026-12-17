import assert from 'node:assert/strict'
import test from 'node:test'
import { readRecentIds, rememberRecentIds } from '../src/utils/recentOptions.js'

const createStorage = () => {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    entries: () => map,
  }
}

test('最近选项兼容旧前缀读取，并写入新前缀', () => {
  const storage = createStorage()
  globalThis.localStorage = storage
  const key = 'traits'
  storage.setItem(
    `simarchive:recent-options:${key}`,
    JSON.stringify(['old-a', 'old-b']),
  )

  assert.deepEqual(readRecentIds(key), ['old-a', 'old-b'])

  rememberRecentIds(key, 'new-item')
  assert.deepEqual(readRecentIds(key), ['new-item', 'old-a', 'old-b'])
  assert.equal(
    storage.getItem(`sims3-family-archives:recent-options:${key}`),
    JSON.stringify(['new-item', 'old-a', 'old-b']),
  )
  assert.equal(
    storage.getItem(`simarchive:recent-options:${key}`),
    JSON.stringify(['old-a', 'old-b']),
  )
})

test('新前缀已有数据时优先读取新前缀', () => {
  const storage = createStorage()
  globalThis.localStorage = storage
  const key = 'jobs'
  storage.setItem(`simarchive:recent-options:${key}`, JSON.stringify(['legacy']))
  storage.setItem(
    `sims3-family-archives:recent-options:${key}`,
    JSON.stringify(['current']),
  )

  assert.deepEqual(readRecentIds(key), ['current'])
})
