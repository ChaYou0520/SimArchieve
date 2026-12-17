import { defineStore } from 'pinia'

const mockData = {
  siteConfig: {
    title: 'The Sims3 Family Archives',
    map: '日落溪谷',
    familyName: '莫里家族',
    familyNames: {},
    familyHeads: {},
    mainFamilyKey: '',
    theme: 'warm',
    profileOptions: {},
    headOfFamily: '',
    generationHeads: {},
    generation: 1,
  },
  characters: [
    {
      id: 'char-1',
      name: '艾琳·莫里',
      gender: 'female',
      ageStage: '青年',
      birthRank: 1,
      deceased: false,
      avatar: '',
      traits: ['雄心勃勃', '爱整洁'],
      lifetimeRewards: [],
      photos: {},
      parentIds: [],
    },
    {
      id: 'char-2',
      name: '小汤姆·莫里',
      gender: 'male',
      ageStage: '儿童',
      birthRank: 1,
      deceased: false,
      avatar: '',
      traits: ['开朗', '淘气'],
      lifetimeRewards: [],
      photos: {},
      parentIds: ['char-1'],
    },
  ],
  relationships: [],
  treeOffsets: {},
  stories: [
    {
      id: 'story-1',
      generation: 1,
      timeLabel: '第一代：初来乍到',
      content: '莫里一家带着仅有的积蓄搬到日落溪谷，在湖畔路15号开始了新的生活。',
      tags: ['第一代', '迁居'],
      characterIds: ['char-1', 'char-2'],
    },
  ],
  houses: [
    {
      id: 'house-1',
      address: '湖畔路15号',
      name: '莫里小屋',
      period: '第一代',
      photo: '',
    },
  ],
  houseRenovations: [],
}

export const useFamilyStore = defineStore('family', {
  state: () => structuredClone(mockData),
  persist: true,
})
