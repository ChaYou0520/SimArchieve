import { getParentIds } from './relations'

export const createCharacterByName = (store, rawName) => {
  const name = String(rawName ?? '').trim()
  if (!name) return null
  const existing = store.characters.find((item) => item.name === name)
  if (existing) return existing
  const parts = name
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
  const givenName = parts[0] ?? name
  const surname = parts.slice(1).join('·')
  const character = {
    id: `char-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: [givenName, surname].filter(Boolean).join('·'),
    givenName,
    surname,
    gender: '',
    ageStage: '',
    quality: null,
    species: '人类',
    deceased: false,
    birthRank: 1,
    zodiac: '',
    traits: [],
    socialTraits: [],
    academicTraits: [],
    degree: '',
    category: '',
    branch: 'default',
    level: 1,
    title: '',
    isRetired: false,
    lifetimeRewards: [],
    photos: {},
    favorites: { color: '', food: '', music: '' },
    lifetimeWish: '',
    wishNote: '',
    wishCompleted: false,
    parentIds: [],
    parentId: null,
  }
  store.characters.push(character)
  return character
}

export const renameHeadReferences = (store, oldName, newName) => {
  if (!oldName || !newName || oldName === newName) return
  if (store.siteConfig.headOfFamily === oldName) {
    store.siteConfig.headOfFamily = newName
  }
  const heads = store.siteConfig.generationHeads
  if (!heads) return
  const next = { ...heads }
  for (const [generation, name] of Object.entries(next)) {
    if (name === oldName) next[generation] = newName
  }
  store.siteConfig.generationHeads = next
}

export const deleteCharacter = (store, id) => {
  const character = store.characters.find((item) => item.id === id)
  if (!character) return null

  store.characters = store.characters.filter((item) => item.id !== id)

  for (const other of store.characters) {
    const parentIds = getParentIds(other)
    if (!parentIds.includes(id)) continue
    other.parentIds = parentIds.filter((parentId) => parentId !== id)
    other.parentId = other.parentIds[0] ?? null
  }

  if (Array.isArray(store.relationships)) {
    store.relationships = store.relationships.filter(
      (relation) => relation.fromId !== id && relation.toId !== id,
    )
  }

  for (const story of store.stories ?? []) {
    if (!Array.isArray(story.characterIds)) continue
    if (!story.characterIds.includes(id)) continue
    story.characterIds = story.characterIds.filter(
      (characterId) => characterId !== id,
    )
  }

  if (store.treeOffsets && id in store.treeOffsets) {
    delete store.treeOffsets[id]
  }

  const familyHeads = store.siteConfig?.familyHeads
  if (familyHeads && typeof familyHeads === 'object') {
    store.siteConfig.familyHeads = Object.fromEntries(
      Object.entries(familyHeads).filter(([, headId]) => headId !== id),
    )
  }

  const nameStillExists = store.characters.some(
    (item) => item.name === character.name,
  )
  if (!nameStillExists) {
    if (store.siteConfig.headOfFamily === character.name) {
      store.siteConfig.headOfFamily = ''
    }
    if (store.siteConfig.generationHeads) {
      const heads = { ...store.siteConfig.generationHeads }
      for (const [generation, name] of Object.entries(heads)) {
        if (name === character.name) delete heads[generation]
      }
      store.siteConfig.generationHeads = heads
    }
  }

  return character
}
