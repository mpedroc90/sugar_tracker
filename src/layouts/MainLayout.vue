<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';

const route = useRoute();
const router = useRouter();
const { session, signOut } = useAuth();

const drawer = ref(false);

const links = [
  { to: '/', label: 'Calculator', icon: 'calculate' },
  { to: '/patients', label: 'Patients', icon: 'groups' },
];

// Close the menu after navigating.
watch(
  () => route.fullPath,
  () => (drawer.value = false),
);

async function onSignOut() {
  drawer.value = false;
  await signOut();
  await router.push('/');
}
</script>

<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <q-btn
          flat
          dense
          round
          icon="menu"
          aria-label="Menu"
          data-test="menu-btn"
          @click="drawer = !drawer"
        />
        <q-toolbar-title>Sugar Tracker</q-toolbar-title>
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawer" overlay behavior="mobile" :width="280" data-test="drawer">
      <div class="column full-height no-wrap">
        <q-list class="col">
          <q-item
            v-for="l in links"
            :key="l.to"
            :to="l.to"
            exact
            clickable
            active-class="text-primary text-weight-medium"
            data-test="nav-link"
          >
            <q-item-section avatar><q-icon :name="l.icon" /></q-item-section>
            <q-item-section>{{ l.label }}</q-item-section>
          </q-item>
        </q-list>

        <q-separator />
        <q-list class="safe-bottom">
          <q-item v-if="session" clickable data-test="sign-out" @click="onSignOut">
            <q-item-section avatar><q-icon name="logout" /></q-item-section>
            <q-item-section>
              <q-item-label>Sign out</q-item-label>
              <q-item-label caption class="ellipsis" data-test="email">
                {{ session.user.email }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-else to="/login" clickable data-test="sign-in">
            <q-item-section avatar><q-icon name="login" /></q-item-section>
            <q-item-section>Sign in</q-item-section>
          </q-item>
        </q-list>
      </div>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<style scoped>
.safe-bottom {
  padding-bottom: env(safe-area-inset-bottom);
}
</style>
