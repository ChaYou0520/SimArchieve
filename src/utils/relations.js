import { toChineseNumber } from './chineseNumber'

const stageOrder = ['婴儿', '幼儿', '儿童', '青少年', '青年', '成年', '老年']

export const getParentIds = (character) => {
  if (Array.isArray(character?.parentIds)) {
    return character.parentIds.filter(Boolean)
  }
  return character?.parentId ? [character.parentId] : []
}

// Names are stored as 名·姓, so the last segment is the surname. Older records
// without a separator or explicit surname fall back to the first character.
export const getSurname = (character) => {
  const explicit = String(character?.surname ?? '').trim()
  if (explicit) return explicit
  const name = String(character?.name ?? '').trim()
  if (!name) return ''
  const parts = name
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length > 1) return parts[parts.length - 1]
  return [...name][0] ?? ''
}

export const RELATION_TYPE_GROUPS = [
  {
    label: '情感关系',
    options: [
      { value: 'partner', label: '丈夫 / 妻子' },
      { value: 'boyfriend', label: '男友' },
      { value: 'girlfriend', label: '女友' },
      { value: 'crush', label: '心仪对象' },
    ],
  },
  {
    label: '亲属关系',
    options: [
      { value: 'father', label: '爸爸' },
      { value: 'mother', label: '妈妈' },
      { value: 'son', label: '儿子' },
      { value: 'daughter', label: '女儿' },
      { value: 'olderBrother', label: '哥哥' },
      { value: 'youngerBrother', label: '弟弟' },
      { value: 'olderSister', label: '姐姐' },
      { value: 'youngerSister', label: '妹妹' },
      { value: 'tangOlderBrother', label: '堂哥' },
      { value: 'tangYoungerBrother', label: '堂弟' },
      { value: 'tangOlderSister', label: '堂姐' },
      { value: 'tangYoungerSister', label: '堂妹' },
      { value: 'biaoOlderBrother', label: '表哥' },
      { value: 'biaoYoungerBrother', label: '表弟' },
      { value: 'biaoOlderSister', label: '表姐' },
      { value: 'biaoYoungerSister', label: '表妹' },
      { value: 'grandfather', label: '爷爷' },
      { value: 'grandmother', label: '奶奶' },
      { value: 'grandson', label: '孙子' },
      { value: 'granddaughter', label: '孙女' },
      { value: 'nephew', label: '侄子' },
      { value: 'niece', label: '侄女' },
      { value: 'maternalNephew', label: '外甥' },
      { value: 'maternalNiece', label: '外甥女' },
    ],
  },
  {
    label: '长辈关系',
    options: [
      { value: 'paternalUncleOlder', label: '伯父' },
      { value: 'paternalUncleYounger', label: '叔叔' },
      { value: 'paternalAunt', label: '姑妈' },
      { value: 'maternalUncle', label: '舅舅' },
      { value: 'maternalAunt', label: '姨妈' },
    ],
  },
  {
    label: '创造关系',
    plumbotOnly: true,
    options: [
      { value: 'creator', label: '创造者' },
      { value: 'creation', label: '创造物' },
    ],
  },
]

export const ROBOT_SPECIES = ['晶锥机器人', '模拟机器人']

export const isRobot = (character) =>
  ROBOT_SPECIES.includes(String(character?.species ?? '').trim())

export const isPlumbot = (character) => isRobot(character)

const creatorPairOfEdge = (edge) => {
  if (edge?.type === 'creator') {
    return { creatorId: edge.toId, creationId: edge.fromId }
  }
  if (edge?.type === 'creation') {
    return { creatorId: edge.fromId, creationId: edge.toId }
  }
  return null
}

export const hasOtherCreator = (relationships, type, fromId, toId) => {
  const pair =
    type === 'creator'
      ? { creatorId: toId, creationId: fromId }
      : type === 'creation'
        ? { creatorId: fromId, creationId: toId }
        : null
  if (!pair) return false
  return (Array.isArray(relationships) ? relationships : []).some((edge) => {
    const other = creatorPairOfEdge(edge)
    return (
      other &&
      other.creationId === pair.creationId &&
      other.creatorId !== pair.creatorId
    )
  })
}

export const getCreatorId = (relationships, creationId) => {
  for (const edge of Array.isArray(relationships) ? relationships : []) {
    const pair = creatorPairOfEdge(edge)
    if (pair && pair.creationId === creationId) return pair.creatorId
  }
  return ''
}

export const withoutCreatorEdges = (relationships, creationId) =>
  (Array.isArray(relationships) ? relationships : []).filter((edge) => {
    const pair = creatorPairOfEdge(edge)
    return !pair || pair.creationId !== creationId
  })

const EXTRA_TYPE_LABELS = {
  nephew: '侄子',
  niece: '侄女',
  maternalNephew: '外甥',
  maternalNiece: '外甥女',
}

export const RELATION_TYPE_LABELS = {
  ...Object.fromEntries(
    RELATION_TYPE_GROUPS.flatMap((group) =>
      group.options.map((option) => [option.value, option.label]),
    ),
  ),
  ...EXTRA_TYPE_LABELS,
}

const SIBLING_TYPES = new Set([
  'olderBrother',
  'youngerBrother',
  'olderSister',
  'youngerSister',
])

const ROMANTIC_TYPES = new Set(['partner', 'boyfriend', 'girlfriend'])

// Crush is one-way: A 心仪 B does not imply B 心仪 A.
const DIRECTED_RELATION_TYPES = new Set(['crush'])

export const isDirectedRelation = (type) => DIRECTED_RELATION_TYPES.has(type)

const byGender = (gender, male, female, fallback = '') => {
  if (gender === 'male') return male
  if (gender === 'female') return female
  return fallback
}

const rankOf = (person) => {
  const rank = Number(person?.birthRank)
  return Number.isFinite(rank) && rank > 0 ? Math.floor(rank) : null
}

const rankTerm = (person, suffix, fallback = '') => {
  const rank = rankOf(person)
  if (!rank) return fallback
  return `${rank === 1 ? '大' : toChineseNumber(rank)}${suffix}`
}

// 「出生」故事的时间戳：先记录的出生视为年长。
const birthTimeOf = (person, birthTimes) => {
  if (!person?.id || !birthTimes) return null
  const raw =
    typeof birthTimes.get === 'function'
      ? birthTimes.get(person.id)
      : birthTimes[person.id]
  const time = Number(raw)
  return Number.isFinite(time) && time > 0 ? time : null
}

const formatRelationType = (type, target) => {
  switch (type) {
    case 'partner':
      return byGender(target?.gender, '丈夫', '妻子', '伴侣')
    case 'son':
      return rankTerm(target, '儿子', '儿子')
    case 'daughter':
      return rankTerm(target, '女儿', '女儿')
    case 'olderBrother':
      return rankTerm(target, '哥', '哥哥')
    case 'youngerBrother':
      return rankTerm(target, '弟', '弟弟')
    case 'olderSister':
      return rankTerm(target, '姐', '姐姐')
    case 'youngerSister':
      return rankTerm(target, '妹', '妹妹')
    case 'paternalUncleOlder':
      return rankTerm(target, '伯', '伯父')
    case 'paternalUncleYounger':
      return rankTerm(target, '叔', '叔叔')
    case 'paternalAunt':
      return rankTerm(target, '姑', '姑妈')
    case 'maternalUncle':
      return rankTerm(target, '舅', '舅舅')
    case 'maternalAunt':
      return rankTerm(target, '姨', '姨妈')
    case 'nephew':
      return rankTerm(target, '侄子', '侄子')
    case 'niece':
      return rankTerm(target, '侄女', '侄女')
    case 'maternalNephew':
      return rankTerm(target, '外甥', '外甥')
    case 'maternalNiece':
      return rankTerm(target, '外甥女', '外甥女')
    default:
      return RELATION_TYPE_LABELS[type] ?? ''
  }
}

export const reverseRelationType = (type, edgeFromCharacter) => {
  switch (type) {
    case 'partner':
      return 'partner'
    case 'boyfriend':
    case 'girlfriend':
      return byGender(edgeFromCharacter?.gender, 'boyfriend', 'girlfriend')
    case 'father':
    case 'mother':
      return byGender(edgeFromCharacter?.gender, 'son', 'daughter')
    case 'son':
    case 'daughter':
      return byGender(edgeFromCharacter?.gender, 'father', 'mother')
    case 'olderBrother':
      return byGender(edgeFromCharacter?.gender, 'youngerBrother', 'youngerSister')
    case 'youngerBrother':
      return byGender(edgeFromCharacter?.gender, 'olderBrother', 'olderSister')
    case 'olderSister':
      return byGender(edgeFromCharacter?.gender, 'youngerBrother', 'youngerSister')
    case 'youngerSister':
      return byGender(edgeFromCharacter?.gender, 'olderBrother', 'olderSister')
    case 'tangOlderBrother':
      return byGender(
        edgeFromCharacter?.gender,
        'tangYoungerBrother',
        'tangYoungerSister',
      )
    case 'tangYoungerBrother':
      return byGender(
        edgeFromCharacter?.gender,
        'tangOlderBrother',
        'tangOlderSister',
      )
    case 'tangOlderSister':
      return byGender(
        edgeFromCharacter?.gender,
        'tangYoungerBrother',
        'tangYoungerSister',
      )
    case 'tangYoungerSister':
      return byGender(
        edgeFromCharacter?.gender,
        'tangOlderBrother',
        'tangOlderSister',
      )
    case 'biaoOlderBrother':
      return byGender(
        edgeFromCharacter?.gender,
        'biaoYoungerBrother',
        'biaoYoungerSister',
      )
    case 'biaoYoungerBrother':
      return byGender(
        edgeFromCharacter?.gender,
        'biaoOlderBrother',
        'biaoOlderSister',
      )
    case 'biaoOlderSister':
      return byGender(
        edgeFromCharacter?.gender,
        'biaoYoungerBrother',
        'biaoYoungerSister',
      )
    case 'biaoYoungerSister':
      return byGender(
        edgeFromCharacter?.gender,
        'biaoOlderBrother',
        'biaoOlderSister',
      )
    case 'grandfather':
    case 'grandmother':
      return byGender(edgeFromCharacter?.gender, 'grandson', 'granddaughter')
    case 'grandson':
    case 'granddaughter':
      return byGender(edgeFromCharacter?.gender, 'grandfather', 'grandmother')
    case 'paternalUncleOlder':
    case 'paternalUncleYounger':
    case 'paternalAunt':
      return byGender(edgeFromCharacter?.gender, 'nephew', 'niece')
    case 'maternalUncle':
    case 'maternalAunt':
      return byGender(edgeFromCharacter?.gender, 'maternalNephew', 'maternalNiece')
    case 'creator':
      return 'creation'
    case 'creation':
      return 'creator'
    default:
      return ''
  }
}

export const findRelationship = (relationships, fromId, toId) => {
  const edges = Array.isArray(relationships) ? relationships : []
  const direct = edges.find(
    (edge) => edge.fromId === fromId && edge.toId === toId,
  )
  if (direct) return { edge: direct, reversed: false }
  const reverse = edges.find(
    (edge) => edge.fromId === toId && edge.toId === fromId,
  )
  if (reverse) return { edge: reverse, reversed: true }
  return null
}

export const relationTypeForDirection = (edge, reversed, characters) => {
  if (!edge) return ''
  if (!reversed) return edge.type
  const edgeFrom = characters.find((item) => item.id === edge.fromId)
  return reverseRelationType(edge.type, edgeFrom)
}

const isOlder = (a, b, characters, birthTimes = null) => {
  const timeA = birthTimeOf(a, birthTimes)
  const timeB = birthTimeOf(b, birthTimes)
  if (timeA != null && timeB != null && timeA !== timeB) {
    return timeA < timeB
  }
  const birthRankA = Number(a?.birthRank)
  const birthRankB = Number(b?.birthRank)
  if (
    Number.isFinite(birthRankA) &&
    Number.isFinite(birthRankB) &&
    birthRankA !== birthRankB
  ) {
    return birthRankA < birthRankB
  }
  const rankA = stageOrder.indexOf(a?.ageStage)
  const rankB = stageOrder.indexOf(b?.ageStage)
  if (rankA !== -1 && rankB !== -1 && rankA !== rankB) return rankA > rankB
  return (
    characters.findIndex((item) => item.id === a?.id) <
    characters.findIndex((item) => item.id === b?.id)
  )
}

const findById = (characters, id) => characters.find((item) => item.id === id)

const grandparentLabel = (from, to, characters) => {
  for (const parentId of getParentIds(from)) {
    const parent = findById(characters, parentId)
    if (!parent) continue
    if (!getParentIds(parent).includes(to.id)) continue
    if (parent.gender === 'male') {
      return byGender(to.gender, '爷爷', '奶奶', '祖辈')
    }
    if (parent.gender === 'female') {
      return byGender(to.gender, '外公', '外婆', '祖辈')
    }
    return byGender(to.gender, '爷爷', '奶奶', '祖辈')
  }
  return ''
}

const grandchildLabel = (from, to, characters) => {
  for (const child of characters) {
    if (!getParentIds(child).includes(from.id)) continue
    if (!getParentIds(to).includes(child.id)) continue
    if (child.gender === 'male') {
      return byGender(to.gender, '孙子', '孙女', '孙辈')
    }
    if (child.gender === 'female') {
      return byGender(to.gender, '外孙', '外孙女', '孙辈')
    }
    return '孙辈'
  }
  return ''
}

export const areSiblings = (a, b, relationships = []) => {
  if (!a || !b || a.id === b.id) return false
  const aParents = getParentIds(a)
  const bParents = getParentIds(b)
  if (
    aParents.length &&
    bParents.length &&
    aParents.some((id) => bParents.includes(id))
  ) {
    return true
  }
  const edges = Array.isArray(relationships) ? relationships : []
  // Follow the sibling chain so one link joins the whole sibling group.
  const queue = [a.id]
  const seen = new Set(queue)
  while (queue.length) {
    const current = queue.pop()
    if (current === b.id) return true
    for (const edge of edges) {
      if (!SIBLING_TYPES.has(edge.type)) continue
      const other =
        edge.fromId === current
          ? edge.toId
          : edge.toId === current
            ? edge.fromId
            : null
      if (!other || seen.has(other)) continue
      seen.add(other)
      queue.push(other)
    }
  }
  return false
}

export const getPartnerIds = (characters, id, relationships) => {
  const ids = new Set()
  for (const edge of relationships) {
    if (!ROMANTIC_TYPES.has(edge.type)) continue
    if (edge.fromId === id) ids.add(edge.toId)
    else if (edge.toId === id) ids.add(edge.fromId)
  }
  // Couples that only share children are still shown as a couple in the tree.
  for (const child of characters) {
    const parentIds = getParentIds(child)
    if (!parentIds.includes(id)) continue
    for (const parentId of parentIds) {
      if (parentId !== id) ids.add(parentId)
    }
  }
  ids.delete(id)
  return [...ids].filter((partnerId) =>
    characters.some((person) => person.id === partnerId),
  )
}

const PARENT_EDGE_TYPES = new Set(['father', 'mother'])
const CHILD_EDGE_TYPES = new Set(['son', 'daughter'])

// 在世的直系亲属：配偶、父母、子女以及可追溯的祖辈和孙辈。
export const getDirectRelativeIds = (
  characters = [],
  personId,
  relationships = [],
) => {
  const all = Array.isArray(characters) ? characters.filter(Boolean) : []
  const byId = new Map(all.map((person) => [person.id, person]))
  if (!byId.has(personId)) return []
  const edges = Array.isArray(relationships) ? relationships : []

  const parentIdsOf = (id) => {
    const ids = new Set(getParentIds(byId.get(id)))
    const creatorId = getCreatorId(edges, id)
    if (creatorId) ids.add(creatorId)
    for (const edge of edges) {
      if (!edge) continue
      if (PARENT_EDGE_TYPES.has(edge.type) && edge.fromId === id) {
        ids.add(edge.toId)
      } else if (CHILD_EDGE_TYPES.has(edge.type) && edge.toId === id) {
        ids.add(edge.fromId)
      }
    }
    ids.delete(id)
    return [...ids].filter((parentId) => byId.has(parentId))
  }

  const childrenOf = new Map(all.map((person) => [person.id, []]))
  for (const person of all) {
    for (const parentId of parentIdsOf(person.id)) {
      const children = childrenOf.get(parentId)
      if (children && !children.includes(person.id)) children.push(person.id)
    }
  }

  const relatives = new Set()
  const collect = (startIds, nextOf) => {
    const queue = [...startIds]
    const seen = new Set([personId])
    while (queue.length) {
      const current = queue.shift()
      if (seen.has(current)) continue
      seen.add(current)
      relatives.add(current)
      for (const nextId of nextOf(current)) {
        if (!seen.has(nextId)) queue.push(nextId)
      }
    }
  }

  collect(parentIdsOf(personId), parentIdsOf)
  collect(childrenOf.get(personId) ?? [], (id) => childrenOf.get(id) ?? [])
  for (const partnerId of getPartnerIds(all, personId, edges)) {
    relatives.add(partnerId)
  }
  relatives.delete(personId)
  return [...relatives].filter((id) => {
    const person = byId.get(id)
    return person && !person.deceased
  })
}

const siblingLabel = (target, reference, characters, birthTimes) => {
  const older = isOlder(target, reference, characters, birthTimes)
  return byGender(
    target.gender,
    older ? rankTerm(target, '哥', '哥哥') : rankTerm(target, '弟', '弟弟'),
    older ? rankTerm(target, '姐', '姐姐') : rankTerm(target, '妹', '妹妹'),
    '手足',
  )
}

// Cousins are inferred from the parents' sibling link. 堂 applies when both
// connecting parents are male (paternal uncles), otherwise 表.
const cousinKindFor = (a, b, characters, relationships) => {
  const aParents = getParentIds(a)
    .map((id) => findById(characters, id))
    .filter(Boolean)
  const bParents = getParentIds(b)
    .map((id) => findById(characters, id))
    .filter(Boolean)
  for (const aParent of aParents) {
    for (const bParent of bParents) {
      if (aParent.id === bParent.id) continue
      if (!areSiblings(aParent, bParent, relationships)) continue
      return aParent.gender === 'male' && bParent.gender === 'male'
        ? 'tang'
        : 'biao'
    }
  }
  return ''
}

const cousinLabel = (from, to, characters, relationships, birthTimes) => {
  const kind = cousinKindFor(from, to, characters, relationships)
  if (!kind) return ''
  const prefix = kind === 'tang' ? '堂' : '表'
  const older = isOlder(to, from, characters, birthTimes)
  return byGender(
    to.gender,
    `${prefix}${older ? '哥' : '弟'}`,
    `${prefix}${older ? '姐' : '妹'}`,
    `${prefix}亲`,
  )
}

// Spouses of cousins: 堂姐夫 / 堂妹夫 / 堂嫂 / 堂弟媳 and 表 counterparts.
const cousinSpouseLabel = (from, to, characters, relationships, birthTimes) => {
  for (const cousin of characters) {
    if (cousin.id === from.id || cousin.id === to.id) continue
    const kind = cousinKindFor(from, cousin, characters, relationships)
    if (!kind) continue
    if (!getPartnerIds(characters, cousin.id, relationships).includes(to.id)) {
      continue
    }
    const prefix = kind === 'tang' ? '堂' : '表'
    const older = isOlder(cousin, from, characters, birthTimes)
    if (cousin.gender === 'female') {
      return byGender(
        to.gender,
        `${prefix}${older ? '姐夫' : '妹夫'}`,
        `${prefix}${older ? '姐嫂' : '妹媳'}`,
        `${prefix}${older ? '姐夫' : '妹夫'}`,
      )
    }
    if (cousin.gender === 'male') {
      return byGender(
        to.gender,
        `${prefix}${older ? '哥夫' : '弟夫'}`,
        `${prefix}${older ? '嫂' : '弟媳'}`,
        `${prefix}${older ? '嫂' : '弟媳'}`,
      )
    }
    return `${prefix}${older ? '姐夫' : '妹夫'}`
  }
  return ''
}

// The partner's cousins are addressed with the same 堂/表 terms.
const partnerCousinLabel = (from, to, characters, relationships, birthTimes) => {
  for (const partnerId of getPartnerIds(characters, from.id, relationships)) {
    const partner = findById(characters, partnerId)
    if (!partner || partner.id === to.id) continue
    const label = cousinLabel(partner, to, characters, relationships, birthTimes)
    if (label) return label
  }
  return ''
}

const siblingSpouseLabel = (
  sibling,
  spouse,
  reference,
  characters,
  birthTimes,
) => {
  const older = isOlder(sibling, reference, characters, birthTimes)
  if (sibling.gender === 'female') {
    return byGender(
      spouse.gender,
      older ? rankTerm(sibling, '姐夫', '姐夫') : rankTerm(sibling, '妹夫', '妹夫'),
      older ? rankTerm(sibling, '姐嫂', '姐嫂') : rankTerm(sibling, '妹媳', '妹媳'),
      older ? '姐夫' : '妹夫',
    )
  }
  if (sibling.gender === 'male') {
    return byGender(
      spouse.gender,
      older ? rankTerm(sibling, '哥夫', '哥夫') : rankTerm(sibling, '弟夫', '弟夫'),
      older ? rankTerm(sibling, '嫂', '嫂子') : rankTerm(sibling, '弟妹', '弟妹'),
      older ? '嫂子' : '弟媳',
    )
  }
  return '姻亲'
}

const partnerSiblingLabel = (partner, sibling, characters, birthTimes) => {
  const older = isOlder(sibling, partner, characters, birthTimes)
  if (partner.gender === 'female') {
    return byGender(
      sibling.gender,
      older ? '大舅子' : '小舅子',
      older ? '大姨子' : '小姨子',
      '姻亲',
    )
  }
  if (partner.gender === 'male') {
    return byGender(
      sibling.gender,
      older ? '大伯哥' : '小叔子',
      older ? '大姑子' : '小姑子',
      '姻亲',
    )
  }
  return byGender(
    sibling.gender,
    older ? '伴侣的哥哥' : '伴侣的弟弟',
    older ? '伴侣的姐姐' : '伴侣的妹妹',
    '姻亲',
  )
}

const parentSiblingLabel = (from, to, characters, relationships, birthTimes) => {
  const parents = getParentIds(from)
    .map((id) => findById(characters, id))
    .filter(Boolean)

  for (const parent of parents) {
    if (parent.id === to.id) continue
    if (!areSiblings(parent, to, relationships)) continue
    const older = isOlder(to, parent, characters, birthTimes)
    if (parent.gender === 'male') {
      if (to.gender === 'male') {
        return older ? rankTerm(to, '伯', '伯父') : rankTerm(to, '叔', '叔叔')
      }
      if (to.gender === 'female') return rankTerm(to, '姑', '姑妈')
    } else if (parent.gender === 'female') {
      if (to.gender === 'male') return rankTerm(to, '舅', '舅舅')
      if (to.gender === 'female') return rankTerm(to, '姨', '姨妈')
    } else {
      return byGender(
        to.gender,
        older ? '伯父' : '叔叔',
        '姑妈',
        '长辈',
      )
    }
  }
  return ''
}

const nephewLabel = (from, to, characters, relationships) => {
  for (const sibling of characters) {
    if (sibling.id === from.id || sibling.id === to.id) continue
    if (!areSiblings(from, sibling, relationships)) continue
    if (!getParentIds(to).includes(sibling.id)) continue
    if (sibling.gender === 'male') {
      return byGender(
        to.gender,
        rankTerm(to, '侄子', '侄子'),
        rankTerm(to, '侄女', '侄女'),
        '侄辈',
      )
    }
    if (sibling.gender === 'female') {
      return byGender(
        to.gender,
        rankTerm(to, '外甥', '外甥'),
        rankTerm(to, '外甥女', '外甥女'),
        '甥辈',
      )
    }
  }
  return ''
}

const siblingInLawLabel = (
  from,
  to,
  characters,
  relationships,
  birthTimes,
) => {
  for (const sibling of characters) {
    if (sibling.id === from.id || sibling.id === to.id) continue
    if (!areSiblings(from, sibling, relationships)) continue
    if (!getPartnerIds(characters, sibling.id, relationships).includes(to.id)) {
      continue
    }
    return siblingSpouseLabel(sibling, to, from, characters, birthTimes)
  }
  return ''
}

const partnerSiblingInLawLabel = (
  from,
  to,
  characters,
  relationships,
  birthTimes,
) => {
  for (const partnerId of getPartnerIds(characters, from.id, relationships)) {
    const partner = findById(characters, partnerId)
    if (!partner || partner.id === to.id) continue
    if (!areSiblings(partner, to, relationships)) continue
    return partnerSiblingLabel(partner, to, characters, birthTimes)
  }
  return ''
}

export const getRelationLabel = (
  characters,
  fromId,
  toId,
  relationships = [],
  birthTimes = null,
  familyMemberIds = null,
) => {
  if (!fromId || !toId || fromId === toId) return ''

  const from = findById(characters, fromId)
  const to = findById(characters, toId)
  if (!from || !to) return ''

  const edges = Array.isArray(relationships) ? relationships : []
  const direct = edges.find(
    (edge) => edge.fromId === fromId && edge.toId === toId,
  )
  if (direct?.label) return direct.label
  if (direct) {
    const label = formatRelationType(direct.type, to)
    if (label) return label
  }

  const reverse = edges.find(
    (edge) => edge.fromId === toId && edge.toId === fromId,
  )
  if (reverse) {
    const reverseType = reverseRelationType(reverse.type, to)
    const label = reverseType ? formatRelationType(reverseType, to) : ''
    if (label) return label
  }

  const fromParents = getParentIds(from)
  const toParents = getParentIds(to)

  if (fromParents.includes(to.id)) {
    return byGender(to.gender, '爸爸', '妈妈', '家长')
  }
  if (toParents.includes(from.id)) {
    return byGender(
      to.gender,
      rankTerm(to, '儿子', '儿子'),
      rankTerm(to, '女儿', '女儿'),
      '孩子',
    )
  }

  if (areSiblings(from, to, relationships)) {
    return siblingLabel(to, from, characters, birthTimes)
  }

  if (getPartnerIds(characters, from.id, relationships).includes(to.id)) {
    return byGender(to.gender, '丈夫', '妻子', '伴侣')
  }

  const cousin = cousinLabel(from, to, characters, relationships, birthTimes)
  if (cousin) return cousin

  const cousinSpouse = cousinSpouseLabel(
    from,
    to,
    characters,
    relationships,
    birthTimes,
  )
  if (cousinSpouse) return cousinSpouse

  const siblingInLaw = siblingInLawLabel(
    from,
    to,
    characters,
    relationships,
    birthTimes,
  )
  if (siblingInLaw) return siblingInLaw

  const partnerSibling = partnerSiblingInLawLabel(
    from,
    to,
    characters,
    relationships,
    birthTimes,
  )
  if (partnerSibling) return partnerSibling

  const partnerCousin = partnerCousinLabel(
    from,
    to,
    characters,
    relationships,
    birthTimes,
  )
  if (partnerCousin) return partnerCousin

  const nephew = nephewLabel(from, to, characters, relationships)
  if (nephew) return nephew

  const parentSibling = parentSiblingLabel(
    from,
    to,
    characters,
    relationships,
    birthTimes,
  )
  if (parentSibling) return parentSibling

  const grandparent = grandparentLabel(from, to, characters)
  if (grandparent) return grandparent

  const grandchild = grandchildLabel(from, to, characters)
  if (grandchild) return grandchild

  const fromRobot = isRobot(from)
  const toRobot = isRobot(to)
  const bothInFamily =
    !familyMemberIds ||
    (familyMemberIds.has(from.id) && familyMemberIds.has(to.id))
  if (bothInFamily) {
    if (fromRobot && !toRobot) return '家庭成员'
    if (!fromRobot && toRobot) return `家庭${String(to.species).trim()}`
  }

  return ''
}
