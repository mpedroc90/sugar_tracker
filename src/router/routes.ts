import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/CalculatorPage.vue') },
      { path: 'practice', component: () => import('@/pages/PracticePage.vue') },
      { path: 'foods', component: () => import('@/pages/FoodsPage.vue') },
      { path: 'login', component: () => import('@/pages/LoginPage.vue') },
      { path: 'patients', component: () => import('@/pages/PatientsPage.vue') },
      { path: 'patients/:id/settings', component: () => import('@/pages/SettingsPage.vue') },
      { path: 'join/:token', component: () => import('@/pages/JoinPage.vue') },
    ],
  },

  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue'),
  },
];

export default routes;
