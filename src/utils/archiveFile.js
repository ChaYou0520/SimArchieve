export const ARCHIVE_APP_ID = 'Sims3FamilyArchives'
export const LEGACY_ARCHIVE_APP_IDS = ['SimArchive']

const SUPPORTED_APP_IDS = new Set([ARCHIVE_APP_ID, ...LEGACY_ARCHIVE_APP_IDS])

export const isSupportedArchiveAppId = (appId) =>
  !appId || SUPPORTED_APP_IDS.has(appId)

export const normalizeArchive = (raw) => {
  if (raw?.app && !isSupportedArchiveAppId(raw.app)) return null
  const data = raw?.data && typeof raw.data === 'object' ? raw.data : raw
  if (!data || !Array.isArray(data.characters)) return null
  const validCharacters = data.characters.every(
    (item) => item && typeof item === 'object' && item.id,
  )
  if (!validCharacters) return null
  return {
    siteConfig:
      data.siteConfig && typeof data.siteConfig === 'object'
        ? {
            title: 'The Sims3 Family Archives',
            map: '',
            familyName: '',
            familyNames: {},
            familyHeads: {},
            mainFamilyKey: '',
            theme: 'warm',
            profileOptions: {},
            headOfFamily: '',
            generationHeads: {},
            generation: 1,
            ...data.siteConfig,
          }
        : null,
    characters: data.characters,
    relationships: Array.isArray(data.relationships)
      ? data.relationships
      : [],
    treeOffsets:
      data.treeOffsets && typeof data.treeOffsets === 'object'
        ? data.treeOffsets
        : {},
    stories: Array.isArray(data.stories) ? data.stories : [],
    houses: Array.isArray(data.houses) ? data.houses : [],
  }
}
