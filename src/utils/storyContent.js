export const BIRTH_TAG = '出生'
export const MOVE_TAG = '迁居'
export const RENOVATION_TAG = '装修'

const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'link',
  'meta',
  'form',
  'input',
  'textarea',
  'select',
  'button',
  'svg',
  'math',
])

const URL_ATTRIBUTES = new Set(['href', 'src', 'xlink:href'])

const escapeHtml = (value) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const escapeRegExp = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const looksLikeHtml = (value) => /<\/?[a-z][^>]*>/i.test(value)

const sanitizeNode = (element) => {
  for (const child of Array.from(element.children)) {
    const tag = child.tagName.toLowerCase()
    if (BLOCKED_TAGS.has(tag)) {
      child.remove()
      continue
    }
    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on') || name === 'srcdoc') {
        child.removeAttribute(attr.name)
        continue
      }
      if (!URL_ATTRIBUTES.has(name)) continue
      const href = attr.value.trim().toLowerCase()
      if (
        href.startsWith('javascript:') ||
        href.startsWith('vbscript:') ||
        href.startsWith('data:text/html')
      ) {
        child.removeAttribute(attr.name)
      }
    }
    sanitizeNode(child)
  }
}

const buildMentionPattern = (names) => {
  if (!names.length) return null
  const sorted = names.slice().sort((a, b) => b.length - a.length)
  return new RegExp(`@(${sorted.map(escapeRegExp).join('|')})`, 'g')
}

const linkMentions = (node, pattern, nameToId) => {
  const text = node.nodeValue ?? ''
  if (!text.includes('@')) return null
  pattern.lastIndex = 0
  const doc = node.ownerDocument
  const fragment = doc.createDocumentFragment()
  let cursor = 0
  let match = pattern.exec(text)
  let replaced = false
  while (match) {
    const id = nameToId.get(match[1])
    if (!id) {
      match = pattern.exec(text)
      continue
    }
    replaced = true
    if (match.index > cursor) {
      fragment.appendChild(doc.createTextNode(text.slice(cursor, match.index)))
    }
    const anchor = doc.createElement('a')
    anchor.href = `/character/${id}`
    anchor.dataset.characterId = id
    anchor.className = 'story-mention'
    anchor.textContent = `@${match[1]}`
    fragment.appendChild(anchor)
    cursor = match.index + match[0].length
    match = pattern.exec(text)
  }
  if (!replaced) return null
  if (cursor < text.length) {
    fragment.appendChild(doc.createTextNode(text.slice(cursor)))
  }
  return fragment
}

const walkTextNodes = (root, callback) => {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue?.includes('@')) return NodeFilter.FILTER_REJECT
        const parent = node.parentElement
        if (!parent) return NodeFilter.FILTER_REJECT
        if (parent.closest('a, script, style, code, pre')) {
          return NodeFilter.FILTER_REJECT
        }
        return NodeFilter.FILTER_ACCEPT
      },
    },
  )
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  nodes.forEach(callback)
}

/**
 * 把存档里的内容渲染成安全 HTML：清理危险标签/属性，并将 @姓名
 * 替换为指向人物详情页的链接。旧版本存的纯文本也能正常显示。
 */
export const renderStoryHtml = (content, characters = []) => {
  const raw = String(content ?? '')
  if (!raw.trim()) return ''

  const source = looksLikeHtml(raw)
    ? raw
    : escapeHtml(raw).replace(/\r?\n/g, '<br>')

  const doc = new DOMParser().parseFromString(
    `<div id="story-root">${source}</div>`,
    'text/html',
  )
  const root = doc.getElementById('story-root')
  if (!root) return ''

  sanitizeNode(root)

  const nameToId = new Map(
    characters
      .filter((person) => person?.name && person?.id)
      .map((person) => [person.name, person.id]),
  )
  const pattern = buildMentionPattern([...nameToId.keys()])
  if (pattern) {
    walkTextNodes(root, (node) => {
      const fragment = linkMentions(node, pattern, nameToId)
      if (fragment) node.parentNode?.replaceChild(fragment, node)
    })
  }

  return root.innerHTML
}

export const getStoryTimestamp = (story) => {
  const created = Number(story?.createdAt)
  if (Number.isFinite(created) && created > 0) return created
  const fromId = String(story?.id ?? '').match(/^story-(\d{10,})-/)
  return fromId ? Number(fromId[1]) : null
}

/**
 * 人物 id → 最早一条「出生」故事的时间戳。族谱与亲属称谓用它
 * 校正长幼顺序（先记录的出生 = 年长）。
 */
export const getBirthTimes = (stories = []) => {
  const times = new Map()
  for (const story of Array.isArray(stories) ? stories : []) {
    if (!Array.isArray(story?.tags) || !story.tags.includes(BIRTH_TAG)) continue
    const timestamp = getStoryTimestamp(story)
    if (timestamp == null) continue
    for (const id of story.characterIds ?? []) {
      if (!id) continue
      const previous = times.get(id)
      if (previous == null || timestamp < previous) times.set(id, timestamp)
    }
  }
  return times
}
