import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import Home from '../views/Home.vue'
import Members from '../views/Members.vue'
import FamilyTree from '../views/FamilyTree.vue'
import CharacterDetail from '../views/CharacterDetail.vue'
import Stories from '../views/Stories.vue'
import Houses from '../views/Houses.vue'
import Admin from '../views/Admin.vue'

const router = createRouter({
  history:
    import.meta.env.MODE === 'portable'
      ? createWebHashHistory()
      : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: Home },
    { path: '/members', name: 'members', component: Members },
    { path: '/family-tree', name: 'family-tree', component: FamilyTree },
    { path: '/character/:id', name: 'character-detail', component: CharacterDetail, props: true },
    { path: '/stories', name: 'stories', component: Stories },
    { path: '/houses', name: 'houses', component: Houses },
    { path: '/admin', name: 'admin', component: Admin },
  ],
})

export default router
