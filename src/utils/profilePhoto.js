const photoKeyByStage = {
  婴儿: 'child',
  幼儿: 'toddler',
  儿童: 'child',
  青少年: 'adolescent',
  青年: 'teen',
  成年: 'adult',
  老年: 'elder',
}

export const getProfilePhoto = (character) => {
  if (!character) return ''
  if (character.avatar) return character.avatar
  const key = photoKeyByStage[character.ageStage]
  return (key && character.photos?.[key]) || ''
}

const avatarPalette = ['#e8b183', '#d98b7a', '#9db894', '#8fa7c4']

export const getAvatarStyle = (name) => {
  const seed = [...(name ?? '')].reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0,
  )
  return { background: avatarPalette[seed % avatarPalette.length] }
}
