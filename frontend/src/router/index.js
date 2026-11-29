import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'Main',
    component: () => import('@/pages/Main.vue'),
  },
  {
    path: '/movie/:id',
    name: 'MoviePage',
    component: () => import('@/pages/MoviePage.vue'),
  },
  {
    path: '/movie-select/:id',
    name: 'MovieSelect',
    component: () => import('@/pages/MovieSelect.vue'),
  },
  {
    path: '/payment',
    name: 'Payment',
    component: () => import('@/pages/PaymentPage.vue'),
  },
  {
    path: '/my-tickets',
    name: 'MyTickets',
    component: () => import('@/pages/MyTicketsPage.vue'),
    beforeEnter: () => localStorage.getItem('token') ? true : '/',
  },
  {
    path: '/admin',
    name: 'AdminDashboard',
    component: () => import('@/pages/AdminDashboard.vue'),
    beforeEnter: () => {
      try {
        const user = JSON.parse(localStorage.getItem('user') || 'null')
        return user?.role === 'ADMIN' && localStorage.getItem('token') ? true : '/'
      } catch {
        return '/'
      }
    },
  },
  {
    path: '/admin/add-film',
    redirect: '/admin',
  },
  {
    path: '/cinemas',
    name: 'Cinemas',
    component: () => import('@/pages/CinemasPage.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
