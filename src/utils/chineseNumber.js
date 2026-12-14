const chineseDigits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']
const digitMap = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}

export const parseChineseNumber = (value) => {
  const text = String(value ?? '').trim()
  if (/^\d+$/.test(text)) return Number(text)
  if (text === '十') return 10
  const tens = text.match(/^([一二三四五六七八九两])?十([一二三四五六七八九])?$/)
  if (tens) {
    const high = tens[1] ? digitMap[tens[1]] : 1
    const low = tens[2] ? digitMap[tens[2]] : 0
    return high * 10 + low
  }
  if (text.length === 1 && text in digitMap) return digitMap[text]
  return null
}

export const toChineseNumber = (value) => {
  const n = Number(value) || 1
  if (n < 10) return chineseDigits[n]
  if (n < 20) return `十${n % 10 ? chineseDigits[n % 10] : ''}`
  if (n < 100) {
    return `${chineseDigits[Math.floor(n / 10)]}十${n % 10 ? chineseDigits[n % 10] : ''}`
  }
  return String(n)
}
