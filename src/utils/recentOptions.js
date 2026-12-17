const STORAGE_PREFIX = 'sims3-family-archives:recent-options:'
const LEGACY_STORAGE_PREFIX = 'simarchive:recent-options:'

export const RECENT_LIMIT = 10

export const readRecentIds = (key) => {
  if (!key) return []
  try {
    const raw =
      localStorage.getItem(`${STORAGE_PREFIX}${key}`) ??
      localStorage.getItem(`${LEGACY_STORAGE_PREFIX}${key}`)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === 'string' && id)
      : []
  } catch {
    return []
  }
}

export const rememberRecentIds = (key, ids) => {
  if (!key) return []
  const added = (Array.isArray(ids) ? ids : [ids])
    .map((id) => String(id ?? ''))
    .filter(Boolean)
  if (!added.length) return readRecentIds(key)
  const next = [...new Set([...added, ...readRecentIds(key)])].slice(
    0,
    RECENT_LIMIT,
  )
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(next))
  } catch {
    // 存储不可用时仅在本次会话内生效，忽略即可。
  }
  return next
}
