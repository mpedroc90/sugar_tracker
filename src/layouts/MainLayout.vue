<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';

const router = useRouter();
const { session, signOut } = useAuth();

async function onSignOut() {
  await signOut();
  await router.push('/');
}
</script>

<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <q-toolbar-title>Sugar Tracker</q-toolbar-title>
        <template v-if="session">
          <q-btn flat no-caps label="Patients" to="/patients" />
          <span class="q-mr-sm gt-xs">{{ session.user.email }}</span>
          <q-btn flat no-caps label="Sign out" @click="onSignOut" />
        </template>
        <q-btn v-else flat no-caps label="Sign in" to="/login" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>
