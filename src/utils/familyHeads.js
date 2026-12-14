export const getGenerationHeads = (siteConfig) => {
  const heads = siteConfig?.generationHeads
  if (heads && typeof heads === 'object') {
    const entries = Object.entries(heads)
      .map(([generation, name]) => ({
        generation: Number(generation),
        name: typeof name === 'string' ? name.trim() : '',
      }))
      .filter(
        (item) =>
          Number.isFinite(item.generation) && item.generation > 0 && item.name,
      )
      .sort((a, b) => a.generation - b.generation)
    if (entries.length) return entries
  }

  const legacyName = (siteConfig?.headOfFamily ?? '').trim()
  if (!legacyName) return []
  return [{ generation: Number(siteConfig?.generation) || 1, name: legacyName }]
}
