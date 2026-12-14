import { getStoryTimestamp } from './storyContent'

const storySeq = (story) => {
  const value = Number(story?.seq)
  return Number.isFinite(value) && value > 0 ? value : null
}

const byTime = (entries) =>
  entries
    .slice()
    .sort((a, b) => {
      const timeA = getStoryTimestamp(a.story)
      const timeB = getStoryTimestamp(b.story)
      if (timeA == null && timeB == null) return a.index - b.index
      if (timeA == null) return -1
      if (timeB == null) return 1
      return timeA - timeB || a.index - b.index
    })
    .map((entry) => entry.story)

/**
 * 故事从早到晚的展示顺序。已有 seq 的记录优先按 seq 排，
 * 尚未编号的新记录排在末尾；完全没有 seq 的旧存档按时间排序。
 */
export const getOrderedStories = (stories = []) => {
  const list = Array.isArray(stories) ? stories : []
  const entries = list.map((story, index) => ({ story, index }))
  const sequenced = entries.filter((entry) => storySeq(entry.story) != null)
  const unsequenced = entries.filter((entry) => storySeq(entry.story) == null)

  if (!sequenced.length) return byTime(entries)

  const ordered = sequenced
    .slice()
    .sort(
      (a, b) =>
        storySeq(a.story) - storySeq(b.story) || a.index - b.index,
    )
    .map((entry) => entry.story)

  return [...ordered, ...byTime(unsequenced)]
}

export const assignStorySequence = (orderedStories = []) => {
  orderedStories.forEach((story, index) => {
    story.seq = index + 1
  })
  return orderedStories
}

export const normalizeStorySequence = (stories = []) =>
  assignStorySequence(getOrderedStories(stories))
