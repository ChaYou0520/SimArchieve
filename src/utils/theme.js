export const DEFAULT_THEME = 'warm'

export const THEME_OPTIONS = [
  {
    key: 'warm',
    label: '暖橙',
    primary: '#b26a33',
    tokens: {
      '--sa-accent': '#a4622c',
      '--sa-accent-strong': '#8a4f1f',
      '--sa-accent-deep': '#5a3a1f',
      '--sa-accent-muted': '#b08a63',
      '--sa-accent-border': '#e3b98f',
      '--sa-accent-border-soft': 'rgba(227, 185, 143, 0.75)',
      '--sa-accent-border-hover': '#d9a774',
      '--sa-accent-surface': '#fff8f1',
      '--sa-accent-tab-start': '#fbe3ca',
      '--sa-accent-tab-end': '#f3c197',
      '--sa-accent-gradient-start': '#f0b27a',
      '--sa-accent-gradient-end': '#e58e6d',
      '--sa-accent-ring': 'rgba(164, 98, 44, 0.12)',
      '--sa-accent-ring-strong': 'rgba(224, 173, 118, 0.35)',
      '--sa-heading': '#3d2c1e',
      '--sa-hero-border': '#f2e4d6',
      '--sa-hero-glow-1': 'rgba(255, 211, 159, 0.5)',
      '--sa-hero-glow-2': 'rgba(247, 183, 172, 0.38)',
      '--sa-hero-bg-start': '#fffdf9',
      '--sa-hero-bg-end': '#fff4ea',
      '--sa-hero-shadow': 'rgba(176, 137, 100, 0.1)',
      '--sa-tree-glow-1': 'rgba(255, 214, 170, 0.2)',
      '--sa-tree-glow-2': 'rgba(247, 183, 172, 0.16)',
    },
  },
  {
    key: 'blue',
    label: '蓝色',
    primary: '#3b82f6',
    tokens: {
      '--sa-accent': '#275fbd',
      '--sa-accent-strong': '#1d4ed8',
      '--sa-accent-deep': '#1e3a8a',
      '--sa-accent-muted': '#6d93c7',
      '--sa-accent-border': '#bfd4f2',
      '--sa-accent-border-soft': 'rgba(147, 182, 234, 0.75)',
      '--sa-accent-border-hover': '#93b6ea',
      '--sa-accent-surface': '#eff6ff',
      '--sa-accent-tab-start': '#dbeafe',
      '--sa-accent-tab-end': '#bfdbfe',
      '--sa-accent-gradient-start': '#93c5fd',
      '--sa-accent-gradient-end': '#60a5fa',
      '--sa-accent-ring': 'rgba(37, 99, 235, 0.12)',
      '--sa-accent-ring-strong': 'rgba(59, 130, 246, 0.3)',
      '--sa-heading': '#1e3a5f',
      '--sa-hero-border': '#d7e6fa',
      '--sa-hero-glow-1': 'rgba(147, 197, 253, 0.45)',
      '--sa-hero-glow-2': 'rgba(191, 219, 254, 0.55)',
      '--sa-hero-bg-start': '#fbfdff',
      '--sa-hero-bg-end': '#edf5ff',
      '--sa-hero-shadow': 'rgba(65, 110, 170, 0.1)',
      '--sa-tree-glow-1': 'rgba(147, 197, 253, 0.22)',
      '--sa-tree-glow-2': 'rgba(191, 219, 254, 0.18)',
    },
  },
  {
    key: 'green',
    label: '绿色',
    primary: '#12996b',
    tokens: {
      '--sa-accent': '#0e7a53',
      '--sa-accent-strong': '#0b6b48',
      '--sa-accent-deep': '#14532d',
      '--sa-accent-muted': '#6aa78c',
      '--sa-accent-border': '#b7e2cb',
      '--sa-accent-border-soft': 'rgba(140, 207, 174, 0.75)',
      '--sa-accent-border-hover': '#8ccfae',
      '--sa-accent-surface': '#f0fbf5',
      '--sa-accent-tab-start': '#d1fae5',
      '--sa-accent-tab-end': '#a7f3d0',
      '--sa-accent-gradient-start': '#86efac',
      '--sa-accent-gradient-end': '#4ade80',
      '--sa-accent-ring': 'rgba(16, 143, 102, 0.12)',
      '--sa-accent-ring-strong': 'rgba(18, 153, 107, 0.3)',
      '--sa-heading': '#1e4634',
      '--sa-hero-border': '#d5ecdf',
      '--sa-hero-glow-1': 'rgba(167, 243, 208, 0.45)',
      '--sa-hero-glow-2': 'rgba(134, 239, 172, 0.35)',
      '--sa-hero-bg-start': '#fbfffd',
      '--sa-hero-bg-end': '#edfbf3',
      '--sa-hero-shadow': 'rgba(78, 140, 110, 0.1)',
      '--sa-tree-glow-1': 'rgba(167, 243, 208, 0.22)',
      '--sa-tree-glow-2': 'rgba(134, 239, 172, 0.16)',
    },
  },
  {
    key: 'purple',
    label: '紫色',
    primary: '#7c5cd6',
    tokens: {
      '--sa-accent': '#6a44c8',
      '--sa-accent-strong': '#5b3bb3',
      '--sa-accent-deep': '#4c1d95',
      '--sa-accent-muted': '#9a86c7',
      '--sa-accent-border': '#d6c8f5',
      '--sa-accent-border-soft': 'rgba(189, 166, 238, 0.75)',
      '--sa-accent-border-hover': '#bda6ee',
      '--sa-accent-surface': '#f7f3ff',
      '--sa-accent-tab-start': '#ede9fe',
      '--sa-accent-tab-end': '#ddd6fe',
      '--sa-accent-gradient-start': '#c4b5fd',
      '--sa-accent-gradient-end': '#a78bfa',
      '--sa-accent-ring': 'rgba(124, 77, 214, 0.12)',
      '--sa-accent-ring-strong': 'rgba(124, 92, 214, 0.3)',
      '--sa-heading': '#3b2a63',
      '--sa-hero-border': '#e4dbf7',
      '--sa-hero-glow-1': 'rgba(221, 214, 254, 0.55)',
      '--sa-hero-glow-2': 'rgba(233, 213, 255, 0.45)',
      '--sa-hero-bg-start': '#fcfbff',
      '--sa-hero-bg-end': '#f4efff',
      '--sa-hero-shadow': 'rgba(120, 90, 180, 0.1)',
      '--sa-tree-glow-1': 'rgba(221, 214, 254, 0.28)',
      '--sa-tree-glow-2': 'rgba(233, 213, 255, 0.2)',
    },
  },
]

const THEME_MAP = Object.fromEntries(THEME_OPTIONS.map((item) => [item.key, item]))

const parseHex = (hex) => {
  const value = String(hex).replace('#', '')
  const full =
    value.length === 3
      ? value
          .split('')
          .map((char) => char + char)
          .join('')
      : value
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

const mix = (hex, target, weight) => {
  const base = parseHex(hex)
  const other = parseHex(target)
  return `rgb(${base
    .map((channel, index) =>
      Math.round(channel + (other[index] - channel) * weight),
    )
    .join(', ')})`
}

export const resolveTheme = (key) => THEME_MAP[key] ?? THEME_MAP[DEFAULT_THEME]

export const applyTheme = (key) => {
  const theme = resolveTheme(key)
  const root = document.documentElement
  const rgb = parseHex(theme.primary)

  root.style.setProperty('--el-color-primary', theme.primary)
  root.style.setProperty('--el-color-primary-rgb', rgb.join(', '))
  for (const level of [3, 5, 7, 8, 9]) {
    root.style.setProperty(
      `--el-color-primary-light-${level}`,
      mix(theme.primary, '#ffffff', level / 10),
    )
  }
  root.style.setProperty(
    '--el-color-primary-dark-2',
    mix(theme.primary, '#000000', 0.2),
  )

  for (const [name, value] of Object.entries(theme.tokens)) {
    root.style.setProperty(name, value)
  }
  root.dataset.theme = theme.key
}
