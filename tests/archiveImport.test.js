import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  ARCHIVE_APP_ID,
  isSupportedArchiveAppId,
  normalizeArchive,
} from '../src/utils/archiveFile.js'

const legacyFixtureUrl = new URL(
  './fixtures/legacy-simarchive-export.json',
  import.meta.url,
)

test('旧版 SimArchive 导出文件可正常导入', () => {
  const raw = JSON.parse(readFileSync(legacyFixtureUrl, 'utf8'))
  assert.equal(raw.app, 'SimArchive')

  const archive = normalizeArchive(raw)
  assert.ok(archive)
  assert.equal(archive.characters.length, 1)
  assert.equal(archive.characters[0].id, 'char-legacy-1')
  assert.equal(archive.siteConfig.familyName, '莫里家族')
  assert.deepEqual(archive.relationships, [])
  assert.deepEqual(archive.houses, [])
})

test('新版导出文件可正常导入', () => {
  const archive = normalizeArchive({
    app: ARCHIVE_APP_ID,
    version: 1,
    data: {
      siteConfig: { title: 'The Sims3 Family Archives' },
      characters: [{ id: 'char-new-1', name: '测试人物' }],
    },
  })
  assert.ok(archive)
  assert.equal(archive.characters[0].id, 'char-new-1')
  assert.equal(archive.siteConfig.map, '')
})

test('未知导出标识会被拒绝', () => {
  assert.equal(isSupportedArchiveAppId('SimArchive'), true)
  assert.equal(isSupportedArchiveAppId('Sims3FamilyArchives'), true)
  assert.equal(isSupportedArchiveAppId('OtherApp'), false)
  assert.equal(
    normalizeArchive({ app: 'OtherApp', data: { characters: [] } }),
    null,
  )
})
