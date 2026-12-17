import { getGenerationHeads } from './familyHeads'
import { getCreatorId, getParentIds, getSurname, isRobot } from './relations'

export const CARD_WIDTH = 190
export const CARD_HEIGHT = 88

const PARTNER_GAP = 16
const UNIT_GAP = 48
const ROW_HEIGHT = 128
const MARGIN_X = 40
const MARGIN_BOTTOM = 50
const FAMILY_WIDTH = 158
const FAMILY_HEIGHT = 50
const LEVEL_START = 92
const ROMANTIC_TYPES = new Set(['partner', 'boyfriend', 'girlfriend'])
// Only married partners join a family tree; unmarried boyfriends/girlfriends
// and crushes stay out even when they are co-parents.
const MARRIED_TYPES = new Set(['partner'])
const STAGE_ORDER = ['婴儿', '幼儿', '儿童', '青少年', '青年', '成年', '老年']

const round = (value) => Math.round(value * 10) / 10

export const ALL_FAMILY_KEY = '__all__'

const topAncestorIn = (id, parents, memberIds) => {
  let current = id
  let root = id
  const seen = new Set()
  while (current && !seen.has(current)) {
    seen.add(current)
    root = current
    current = (parents.get(current) ?? []).find((parentId) =>
      memberIds.has(parentId),
    )
    if (current === undefined) current = null
  }
  return root
}

// The main family is identified by its surname. Older archives stored the
// family root character id, so fall back to that person's surname.
const getMainSurname = (allPeople, siteConfig) => {
  const surnames = new Set(allPeople.map(getSurname).filter(Boolean))
  const configured = String(siteConfig?.mainFamilyKey ?? '').trim()
  if (configured && surnames.has(configured)) return configured
  if (configured) {
    const person = allPeople.find((item) => item.id === configured)
    const surname = getSurname(person)
    if (surname && surnames.has(surname)) return surname
  }

  for (const head of getGenerationHeads(siteConfig)) {
    const person = allPeople.find((item) => item.name === head.name)
    const surname = getSurname(person)
    if (surname && surnames.has(surname)) return surname
  }

  const founder = allPeople.find(
    (person) =>
      !getParentIds(person).length &&
      allPeople.some((child) => getParentIds(child).includes(person.id)),
  )
  if (founder) {
    const surname = getSurname(founder)
    if (surname) return surname
  }

  for (const person of allPeople) {
    const surname = getSurname(person)
    if (surname) return surname
  }
  return ''
}

const resolveVisiblePeople = (
  allPeople,
  relationships,
  siteConfig,
  focusId = null,
) => {
  const byId = new Map(allPeople.map((person) => [person.id, person]))

  if (focusId === ALL_FAMILY_KEY) {
    return {
      people: allPeople,
      blood: new Set(allPeople.map((person) => person.id)),
    }
  }

  // One surname maps to exactly one family tree: everyone sharing the
  // focused person's surname belongs to it, regardless of lineage branch.
  const targetSurname =
    (focusId && byId.has(focusId) ? getSurname(byId.get(focusId)) : '') ||
    getMainSurname(allPeople, siteConfig)
  if (!targetSurname) {
    return { people: allPeople, blood: new Set() }
  }

  const blood = new Set(
    allPeople
      .filter((person) => getSurname(person) === targetSurname)
      .map((person) => person.id),
  )

  const edges = Array.isArray(relationships) ? relationships : []
  // Married partners are shown beside the bloodline member, but their own
  // parents, siblings and other relatives stay out of the family tree.
  const spouses = new Map(allPeople.map((person) => [person.id, new Set()]))
  for (const edge of edges) {
    if (!MARRIED_TYPES.has(edge?.type)) continue
    if (!spouses.has(edge.fromId) || !spouses.has(edge.toId)) continue
    spouses.get(edge.fromId).add(edge.toId)
    spouses.get(edge.toId).add(edge.fromId)
  }
  const visible = new Set(blood)
  let changed = true
  while (changed) {
    changed = false
    for (const person of allPeople) {
      if (visible.has(person.id)) continue
      const creatorId = getCreatorId(edges, person.id)
      const partnerOfVisible = [...(spouses.get(person.id) ?? [])].some((id) =>
        visible.has(id),
      )
      if (
        (creatorId && visible.has(creatorId)) ||
        partnerOfVisible
      ) {
        visible.add(person.id)
        changed = true
      }
    }
  }

  return {
    people: allPeople.filter((person) => visible.has(person.id)),
    blood,
  }
}

// Ids of the main family's surname group, used for head selection and to tell
// the main-family view apart from other surnames.
export const getFamilyBloodIds = (
  characters = [],
  relationships = [],
  siteConfig = null,
) => {
  const allPeople = Array.isArray(characters)
    ? characters.filter(Boolean)
    : []
  if (!allPeople.length) return new Set()
  return resolveVisiblePeople(allPeople, relationships, siteConfig).blood
}

// Everyone shown in the main family tree: the surname group plus married
// partners. The homepage uses this so unrelated surnames stay out of its
// member list and counts.
export const getFamilyMemberIds = (
  characters = [],
  relationships = [],
  siteConfig = null,
) => {
  const allPeople = Array.isArray(characters)
    ? characters.filter(Boolean)
    : []
  if (!allPeople.length) return new Set()
  return new Set(
    resolveVisiblePeople(allPeople, relationships, siteConfig).people.map(
      (person) => person.id,
    ),
  )
}

const legacyNameFor = (allPeople, names, surname) => {
  if (names[surname]) return names[surname]
  // Previous versions keyed custom names by the family root character id.
  for (const [key, value] of Object.entries(names)) {
    const person = allPeople.find((item) => item.id === key)
    if (person && getSurname(person) === surname) return value
  }
  return ''
}

const savedHeadFor = (allPeople, heads, surname, memberIds) => {
  const mainHead = heads.__main__
  if (mainHead && memberIds.has(mainHead)) {
    const person = allPeople.find((item) => item.id === mainHead)
    if (getSurname(person) === surname) return mainHead
  }
  if (memberIds.has(heads[surname])) return heads[surname]
  // Previous versions keyed heads by the family root character id.
  for (const [key, value] of Object.entries(heads)) {
    if (!memberIds.has(value)) continue
    const person = allPeople.find((item) => item.id === key)
    if (person && getSurname(person) === surname) return value
  }
  return ''
}

// The family list has one tree per surname plus a 总族谱 overview entry.
export const getFamilyTreeCatalog = (
  characters = [],
  relationships = [],
  siteConfig = null,
) => {
  const allPeople = Array.isArray(characters)
    ? characters.filter(Boolean)
    : []
  if (!allPeople.length) return []
  const byId = new Map(allPeople.map((person) => [person.id, person]))

  const parents = new Map()
  for (const person of allPeople) {
    parents.set(
      person.id,
      getParentIds(person).filter(
        (id) => byId.has(id) && id !== person.id,
      ),
    )
  }

  const groups = new Map()
  for (const person of allPeople) {
    const surname = getSurname(person)
    if (!surname) continue
    if (!groups.has(surname)) groups.set(surname, [])
    groups.get(surname).push(person.id)
  }

  const mainSurname = getMainSurname(allPeople, siteConfig)
  const savedHeads = siteConfig?.familyHeads ?? {}
  const names = siteConfig?.familyNames ?? {}

  const entries = []
  for (const [surname, ids] of groups) {
    const memberIds = new Set(ids)
    entries.push({
      surname,
      memberIds,
      label:
        legacyNameFor(allPeople, names, surname) || `${surname}家族`,
      focusId:
        savedHeadFor(allPeople, savedHeads, surname, memberIds) ||
        topAncestorIn(ids[0], parents, memberIds),
      isMain: surname === mainSurname,
    })
  }

  entries.sort((a, b) => {
    if (a.isMain !== b.isMain) return a.isMain ? -1 : 1
    return a.surname.localeCompare(b.surname, 'zh-Hans-CN')
  })

  const families = entries.map((entry) => ({
    key: entry.isMain ? '__main__' : entry.surname,
    surname: entry.surname,
    label: entry.isMain
      ? siteConfig?.familyName || entry.label
      : entry.label,
    focusId: entry.focusId,
    isMain: entry.isMain,
    isAll: false,
    memberCount: entry.memberIds.size,
  }))

  return [
    {
      key: ALL_FAMILY_KEY,
      surname: '',
      label: '总族谱',
      focusId: null,
      isMain: false,
      isAll: true,
      memberCount: allPeople.length,
    },
    ...families,
  ]
}

export const buildFamilyTreeLayout = (
  characters = [],
  relationships = [],
  offsets = {},
  siteConfig = null,
  focusId = null,
  birthTimes = null,
) => {
  const allPeople = Array.isArray(characters)
    ? characters.filter(Boolean)
    : []
  const { people, blood } = resolveVisiblePeople(
    allPeople,
    relationships,
    siteConfig,
    focusId,
  )
  if (!people.length) {
    return {
      width: 0,
      height: 0,
      cards: [],
      links: [],
      marriages: [],
      family: null,
      blood: new Set(),
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    }
  }

  const byId = new Map(people.map((person) => [person.id, person]))
  const orderIndex = new Map(people.map((person, index) => [person.id, index]))
  const unitOfCharacter = new Map()

  const parentsOf = (person) => {
    const ids = getParentIds(person).filter(
      (id) => byId.has(id) && id !== person.id,
    )
    const creatorId = getCreatorId(relationships, person.id)
    if (
      creatorId &&
      creatorId !== person.id &&
      byId.has(creatorId) &&
      !ids.includes(creatorId)
    ) {
      ids.push(creatorId)
    }
    return ids
  }

  const birthRank = (id) => {
    const rank = Number(byId.get(id)?.birthRank)
    return Number.isFinite(rank) && rank > 0 ? rank : Number.POSITIVE_INFINITY
  }
  const stageRank = (id) => STAGE_ORDER.indexOf(byId.get(id)?.ageStage)
  const orderOf = (id) => orderIndex.get(id) ?? 0
  const birthTimeOf = (id) => {
    if (!birthTimes) return null
    const raw =
      typeof birthTimes.get === 'function'
        ? birthTimes.get(id)
        : birthTimes[id]
    const time = Number(raw)
    return Number.isFinite(time) && time > 0 ? time : null
  }

  // 「出生」故事记录得早 → 年龄更大 → 靠左；没有出生记录时再看排行、
  // 年龄阶段和录入顺序。晶锥机器人默认排在最后。
  const comparePeople = (a, b) => {
    const robotA = isRobot(byId.get(a))
    const robotB = isRobot(byId.get(b))
    if (robotA !== robotB) return robotA ? 1 : -1
    const timeA = birthTimeOf(a)
    const timeB = birthTimeOf(b)
    if (timeA != null && timeB != null && timeA !== timeB) return timeA - timeB
    const rankDiff = birthRank(a) - birthRank(b)
    if (rankDiff) return rankDiff
    const stageDiff = stageRank(b) - stageRank(a)
    if (stageDiff) return stageDiff
    return orderOf(a) - orderOf(b)
  }

  const childCounts = new Map(people.map((person) => [person.id, 0]))
  for (const person of people) {
    for (const parentId of parentsOf(person)) {
      childCounts.set(parentId, (childCounts.get(parentId) ?? 0) + 1)
    }
  }

  const pairs = []
  const pairKeys = new Set()
  const addPair = (a, b) => {
    if (!a || !b || a === b || !byId.has(a) || !byId.has(b)) return
    const key = [a, b].sort().join('|')
    if (pairKeys.has(key)) return
    pairKeys.add(key)
    pairs.push([a, b])
  }

  for (const edge of Array.isArray(relationships) ? relationships : []) {
    if (ROMANTIC_TYPES.has(edge?.type)) addPair(edge.fromId, edge.toId)
  }
  for (const person of people) {
    const parentIds = parentsOf(person)
    if (parentIds.length >= 2) addPair(parentIds[0], parentIds[1])
  }

  const roots = new Map(people.map((person) => [person.id, person.id]))
  const find = (id) => {
    let root = id
    while (roots.get(root) !== root) root = roots.get(root)
    let current = id
    while (roots.get(current) !== root) {
      const next = roots.get(current)
      roots.set(current, root)
      current = next
    }
    return root
  }
  const union = (a, b) => {
    const rootA = find(a)
    const rootB = find(b)
    if (rootA !== rootB) roots.set(rootA, rootB)
  }
  for (const [a, b] of pairs) union(a, b)

  const units = []
  const unitByRoot = new Map()
  for (const person of people) {
    const root = find(person.id)
    let unit = unitByRoot.get(root)
    if (!unit) {
      unit = {
        id: `unit-${units.length}`,
        members: [],
        level: 0,
        blockWidth: 0,
        subtreeWidth: 0,
        children: [],
        parentUnit: null,
        x: 0,
      }
      unitByRoot.set(root, unit)
      units.push(unit)
    }
    unit.members.push(person.id)
    unitOfCharacter.set(person.id, unit)
  }

  const levelCache = new Map()
  const computing = new Set()
  const baseLevel = (id) => {
    if (levelCache.has(id)) return levelCache.get(id)
    if (computing.has(id)) return 0
    computing.add(id)
    const parentIds = parentsOf(byId.get(id))
    const level = parentIds.length
      ? Math.max(...parentIds.map((parentId) => baseLevel(parentId))) + 1
      : 0
    computing.delete(id)
    levelCache.set(id, level)
    return level
  }
  for (const person of people) baseLevel(person.id)

  for (const unit of units) {
    unit.level = Math.max(...unit.members.map((id) => levelCache.get(id) ?? 0))
  }

  const maxLevel = units.length + 2
  for (let guard = 0; guard < 100; guard += 1) {
    let changed = false
    for (const person of people) {
      const childUnit = unitOfCharacter.get(person.id)
      if (!childUnit) continue
      for (const parentId of parentsOf(person)) {
        const parentUnit = unitOfCharacter.get(parentId)
        if (!parentUnit || parentUnit === childUnit) continue
        if (childUnit.level <= parentUnit.level) {
          childUnit.level = Math.min(parentUnit.level + 1, maxLevel)
          changed = true
        }
      }
    }
    if (!changed) break
  }

  const bloodRank = (id) => (blood.size && !blood.has(id) ? 1 : 0)

  for (const unit of units) {
    // The bloodline member stays left, partners sit to the right of them.
    const main = unit.members.slice().sort((a, b) => {
      const bloodA = bloodRank(a)
      const bloodB = bloodRank(b)
      if (bloodA !== bloodB) return bloodA - bloodB
      const parentA = parentsOf(byId.get(a)).length ? 0 : 1
      const parentB = parentsOf(byId.get(b)).length ? 0 : 1
      if (parentA !== parentB) return parentA - parentB
      const childA = childCounts.get(a) ?? 0
      const childB = childCounts.get(b) ?? 0
      if (childA !== childB) return childB - childA
      return orderOf(a) - orderOf(b)
    })[0]
    unit.members = [
      main,
      ...unit.members
        .filter((id) => id !== main)
        .sort((a, b) => orderOf(a) - orderOf(b)),
    ]
    unit.mainId = main
    unit.blockWidth =
      unit.members.length * CARD_WIDTH +
      (unit.members.length - 1) * PARTNER_GAP
  }

  for (const unit of units) {
    const weights = new Map()
    for (const id of unit.members) {
      parentsOf(byId.get(id)).forEach((parentId, index) => {
        const parentUnit = unitOfCharacter.get(parentId)
        if (!parentUnit || parentUnit === unit) return
        weights.set(parentUnit, (weights.get(parentUnit) ?? 0) + (index === 0 ? 2 : 1))
      })
    }
    if (weights.size) {
      unit.parentUnit = [...weights.entries()].sort(
        (a, b) =>
          b[1] - a[1] ||
          orderOf(a[0].members[0]) - orderOf(b[0].members[0]),
      )[0][0]
    }
  }

  for (const unit of units) {
    let current = unit.parentUnit
    const seen = new Set([unit])
    while (current) {
      if (seen.has(current)) {
        unit.parentUnit = null
        break
      }
      seen.add(current)
      current = current.parentUnit
    }
  }

  const topUnits = []
  for (const unit of units) unit.children = []
  for (const unit of units) {
    if (unit.parentUnit) unit.parentUnit.children.push(unit)
    else topUnits.push(unit)
  }

  const childRepresentative = (childUnit, parentUnit) => {
    const linked = childUnit.members.filter((id) =>
      parentsOf(byId.get(id)).some((parentId) =>
        parentUnit.members.includes(parentId),
      ),
    )
    const pool = linked.length ? linked : childUnit.members
    return pool.slice().sort(comparePeople)[0]
  }

  topUnits.sort((a, b) => comparePeople(a.members[0], b.members[0]))
  for (const unit of units) {
    unit.children.sort((a, b) =>
      comparePeople(
        childRepresentative(a, unit),
        childRepresentative(b, unit),
      ),
    )
  }

  const measuring = new Set()
  const measure = (unit) => {
    if (measuring.has(unit)) return unit.blockWidth
    measuring.add(unit)
    if (!unit.children.length) {
      unit.subtreeWidth = unit.blockWidth
    } else {
      let sum = 0
      unit.children.forEach((child, index) => {
        sum += measure(child) + (index ? UNIT_GAP : 0)
      })
      unit.subtreeWidth = Math.max(unit.blockWidth, sum)
    }
    measuring.delete(unit)
    return unit.subtreeWidth
  }

  const place = (unit, left) => {
    if (!unit.children.length) {
      unit.x = left + (unit.subtreeWidth - unit.blockWidth) / 2
      return
    }
    let cursor = left
    for (const child of unit.children) {
      place(child, cursor)
      cursor += child.subtreeWidth + UNIT_GAP
    }
    const span = cursor - UNIT_GAP - left
    const minX = left + (unit.subtreeWidth - unit.blockWidth) / 2
    unit.x = Math.max(minX, left + span / 2 - unit.blockWidth / 2)
  }

  let cursor = MARGIN_X
  for (const unit of topUnits) {
    measure(unit)
    place(unit, cursor)
    cursor += unit.subtreeWidth + UNIT_GAP * 1.5
  }

  const offsetOf = (id) => {
    const raw = offsets && typeof offsets === 'object' ? offsets[id] : null
    const dx = Number(raw?.dx)
    const dy = Number(raw?.dy)
    return {
      dx: Number.isFinite(dx) ? dx : 0,
      dy: Number.isFinite(dy) ? dy : 0,
    }
  }

  const cardById = new Map()
  const cards = []
  for (const unit of units) {
    const top = LEVEL_START + unit.level * ROW_HEIGHT
    unit.members.forEach((id, index) => {
      const person = byId.get(id)
      const offset = offsetOf(id)
      const card = {
        id,
        name: person.name ?? '',
        ageStage: person.ageStage ?? '',
        quality: person.quality ?? null,
        x: unit.x + index * (CARD_WIDTH + PARTNER_GAP) + offset.dx,
        y: top + offset.dy,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        unitId: unit.id,
        memberIndex: index,
      }
      cards.push(card)
      cardById.set(id, card)
    })
  }

  const marriages = []
  for (const [a, b] of pairs) {
    const cardA = cardById.get(a)
    const cardB = cardById.get(b)
    if (!cardA || !cardB || cardA.unitId !== cardB.unitId) continue
    const left = cardA.x <= cardB.x ? cardA : cardB
    const right = left === cardA ? cardB : cardA
    const yLeft = left.y + CARD_HEIGHT / 2 + 14
    const yRight = right.y + CARD_HEIGHT / 2 + 14
    const xLeft = left.x + CARD_WIDTH
    const xRight = right.x

    if (xRight >= xLeft + 2) {
      if (Math.abs(yLeft - yRight) < 1) {
        marriages.push(`M ${round(xLeft)} ${round(yLeft)} H ${round(xRight)}`)
      } else {
        const midX = (xLeft + xRight) / 2
        marriages.push(
          `M ${round(xLeft)} ${round(yLeft)} H ${round(midX)} V ${round(yRight)} H ${round(xRight)}`,
        )
      }
    } else {
      // Cards overlap or were dragged out of order: route the line below both.
      const centerA = cardA.x + CARD_WIDTH / 2
      const centerB = cardB.x + CARD_WIDTH / 2
      const baseY = Math.max(cardA.y, cardB.y) + CARD_HEIGHT + 10
      marriages.push(
        `M ${round(centerA)} ${round(cardA.y + CARD_HEIGHT)} V ${round(baseY)} H ${round(centerB)} V ${round(cardB.y + CARD_HEIGHT)}`,
      )
    }
  }

  const links = []
  const parentGroups = new Map()
  for (const person of people) {
    const childCard = cardById.get(person.id)
    if (!childCard) continue
    const parentIds = parentsOf(person)
    if (!parentIds.length) continue

    const grouped = new Map()
    for (const parentId of parentIds) {
      const parentUnit = unitOfCharacter.get(parentId)
      if (!parentUnit || parentUnit === unitOfCharacter.get(person.id)) continue
      if (!grouped.has(parentUnit)) grouped.set(parentUnit, [])
      grouped.get(parentUnit).push(parentId)
    }

    for (const [parentUnit, ids] of grouped) {
      const key = `${parentUnit.id}|${ids.slice().sort().join(',')}`
      let group = parentGroups.get(key)
      if (!group) {
        const parentCards = ids
          .map((id) => cardById.get(id))
          .filter(Boolean)
        if (!parentCards.length) continue
        const sourceX =
          parentCards.reduce((sum, card) => sum + card.x + CARD_WIDTH / 2, 0) /
          parentCards.length
        const sourceY = Math.max(
          ...parentCards.map((card) => card.y + CARD_HEIGHT),
        )
        group = {
          sourceX,
          sourceY,
          busY: sourceY + 26,
          targets: [],
        }
        parentGroups.set(key, group)
      }
      group.targets.push({
        x: childCard.x + CARD_WIDTH / 2,
        y: childCard.y,
      })
    }
  }

  for (const group of parentGroups.values()) {
    const xs = [group.sourceX, ...group.targets.map((target) => target.x)]
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const segments = [
      `M ${round(group.sourceX)} ${round(group.sourceY)} V ${round(group.busY)}`,
    ]
    if (maxX - minX > 0.5) {
      segments.push(`M ${round(minX)} ${round(group.busY)} H ${round(maxX)}`)
    }
    for (const target of group.targets) {
      segments.push(
        `M ${round(target.x)} ${round(group.busY)} V ${round(target.y)}`,
      )
    }
    links.push(segments.join(' '))
  }

  const minCardX = Math.min(...cards.map((card) => card.x))
  const maxCardX = Math.max(...cards.map((card) => card.x + CARD_WIDTH))
  const minCardY = Math.min(...cards.map((card) => card.y))
  const maxCardY = Math.max(...cards.map((card) => card.y + CARD_HEIGHT))
  const familyX = Math.max(
    MARGIN_X,
    (minCardX + maxCardX) / 2 - FAMILY_WIDTH / 2,
  )
  const familyY = 0
  const familyCenter = familyX + FAMILY_WIDTH / 2

  const topTargets = topUnits.map((unit) => {
    const memberCards = unit.members
      .map((id) => cardById.get(id))
      .filter(Boolean)
    if (!memberCards.length) return null
    const couple = memberCards.length > 1
    return {
      x:
        memberCards.reduce((sum, card) => sum + card.x + CARD_WIDTH / 2, 0) /
        memberCards.length,
      y: couple
        ? Math.min(...memberCards.map((card) => card.y)) + CARD_HEIGHT / 2 + 14
        : Math.min(...memberCards.map((card) => card.y)),
    }
  }).filter(Boolean)

  if (topTargets.length) {
    const busY = FAMILY_HEIGHT + 20
    const xs = [familyCenter, ...topTargets.map((target) => target.x)]
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const segments = [
      `M ${round(familyCenter)} ${FAMILY_HEIGHT} V ${round(busY)}`,
    ]
    if (maxX - minX > 0.5) {
      segments.push(`M ${round(minX)} ${round(busY)} H ${round(maxX)}`)
    }
    for (const target of topTargets) {
      segments.push(
        `M ${round(target.x)} ${round(busY)} V ${round(target.y)}`,
      )
    }
    links.push(segments.join(' '))
  } else if (cards.length) {
    links.push(`M ${round(familyCenter)} ${FAMILY_HEIGHT} V ${LEVEL_START}`)
  }

  const bounds = {
    minX: Math.min(minCardX, familyX),
    minY: Math.min(0, minCardY),
    maxX: Math.max(maxCardX, familyX + FAMILY_WIDTH),
    maxY: Math.max(FAMILY_HEIGHT, maxCardY),
  }
  const width = Math.max(1, bounds.maxX + MARGIN_X)
  const height = Math.max(1, bounds.maxY + MARGIN_BOTTOM)

  return {
    width,
    height,
    cards,
    links,
    marriages,
    blood,
    bounds,
    family: {
      x: familyX,
      y: familyY,
      width: FAMILY_WIDTH,
      height: FAMILY_HEIGHT,
    },
  }
}
