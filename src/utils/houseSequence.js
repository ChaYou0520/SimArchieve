export const getHouseTimestamp = (house) => {
  const created = Number(house?.createdAt)
  if (Number.isFinite(created) && created > 0) return created
  const fromId = String(house?.id ?? '').match(/^house-(\d{10,})-/)
  return fromId ? Number(fromId[1]) : 0
}

const houseSeq = (house) => {
  const value = Number(house?.seq)
  return Number.isFinite(value) && value > 0 ? value : null
}

const byTimeAsc = (entries) =>
  entries
    .slice()
    .sort(
      (a, b) =>
        getHouseTimestamp(a.house) - getHouseTimestamp(b.house) ||
        a.index - b.index,
    )
    .map((entry) => entry.house)

/**
 * 住址从早到晚的顺序。已有 seq 的记录按 seq 排，尚未编号的新住址
 * 追加在末尾（即最新）；完全没有 seq 的旧存档按时间从早到晚。
 */
export const getOrderedHouses = (houses = []) => {
  const list = Array.isArray(houses) ? houses : []
  const entries = list.map((house, index) => ({ house, index }))
  const sequenced = entries.filter((entry) => houseSeq(entry.house) != null)
  const unsequenced = entries.filter((entry) => houseSeq(entry.house) == null)

  if (!sequenced.length) return byTimeAsc(entries)

  const ordered = sequenced
    .slice()
    .sort(
      (a, b) =>
        houseSeq(a.house) - houseSeq(b.house) || a.index - b.index,
    )
    .map((entry) => entry.house)

  return [...ordered, ...byTimeAsc(unsequenced)]
}

export const assignHouseSequence = (orderedHouses = []) => {
  orderedHouses.forEach((house, index) => {
    house.seq = index + 1
  })
  return orderedHouses
}

export const normalizeHouseSequence = (houses = []) =>
  assignHouseSequence(getOrderedHouses(houses))
