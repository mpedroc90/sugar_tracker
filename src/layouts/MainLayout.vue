<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';
import { useSelectedPatient } from '@/lib/selectedPatient';
import { LANGS, useLanguage } from '@/lib/language';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { lang, setLang } = useLanguage();
const route = useRoute();
const router = useRouter();
const { session, signOut } = useAuth();

const drawer = ref(false);
const { patients, patientId, source, label, choose, pickerOpen } = useSelectedPatient();

function openPicker() {
  drawer.value = false;
  pickerOpen.value = true;
}

const links = [
  { to: '/', label: 'nav.calculator', icon: 'calculate' },
  { to: '/practice', label: 'nav.practice', icon: 'school' },
  { to: '/foods', label: 'nav.foods', icon: 'restaurant' },
  { to: '/patients', label: 'nav.patients', icon: 'groups' },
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
          :aria-label="t('nav.menu')"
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
            <q-item-section>{{ t(l.label) }}</q-item-section>
          </q-item>
        </q-list>

        <q-separator />
        <div class="q-pa-md">
          <div class="text-caption text-grey-7 q-mb-xs">{{ t('nav.language') }}</div>
          <q-btn-toggle
            :model-value="lang"
            :options="LANGS.map((l) => ({ label: l.toUpperCase(), value: l }))"
            toggle-color="primary"
            spread
            no-caps
            unelevated
            data-test="drawer-lang"
            @update:model-value="setLang"
          />
        </div>

        <q-separator />
        <q-list>
          <q-item clickable data-test="select-patient" @click="openPicker">
            <q-item-section avatar><q-icon name="swap_horiz" /></q-item-section>
            <q-item-section>
              <q-item-label caption>{{ t('nav.patient') }}</q-item-label>
              <q-item-label data-test="patient-label">{{ label }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <q-separator />
        <q-list class="safe-bottom">
          <q-item v-if="session" clickable data-test="sign-out" @click="onSignOut">
            <q-item-section avatar><q-icon name="logout" /></q-item-section>
            <q-item-section>
              <q-item-label>{{ t('nav.signOut') }}</q-item-label>
              <q-item-label caption class="ellipsis" data-test="email">
                {{ session.user.email }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-else to="/login" clickable data-test="sign-in">
            <q-item-section avatar><q-icon name="login" /></q-item-section>
            <q-item-section>{{ t('nav.signIn') }}</q-item-section>
          </q-item>
        </q-list>
      </div>
    </q-drawer>

    <q-dialog v-model="pickerOpen" position="bottom">
      <q-card class="sheet">
        <q-card-section class="q-pb-none">
          <div class="text-h6">{{ t('nav.calculateFor') }}</div>
        </q-card-section>
        <q-list>
          <q-item
            v-close-popup
            clickable
            :active="source === 'local'"
            data-test="patient-local"
            @click="choose(null)"
          >
            <q-item-section avatar><q-icon name="smartphone" /></q-item-section>
            <q-item-section>
              <q-item-label>{{ t('nav.thisDevice') }}</q-item-label>
              <q-item-label caption>{{ t('nav.factorsOnPhone') }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item
            v-for="p in patients"
            :key="p.id"
            v-close-popup
            clickable
            :active="source === 'patient' && patientId === p.id"
            data-test="patient-option"
            @click="choose(p.id)"
          >
            <q-item-section avatar><q-icon name="person" /></q-item-section>
            <q-item-section>{{ p.name }}</q-item-section>
          </q-item>
          <q-item v-if="!session" v-close-popup to="/login" clickable>
            <q-item-section avatar><q-icon name="login" /></q-item-section>
            <q-item-section>{{ t('nav.signInForPatient') }}</q-item-section>
          </q-item>
        </q-list>
        <div class="safe-bottom" />
      </q-card>
    </q-dialog>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<style scoped>
.safe-bottom {
  padding-bottom: env(safe-area-inset-bottom);
}
.sheet {
  width: 100%;
  max-width: 480px;
}
</style>
