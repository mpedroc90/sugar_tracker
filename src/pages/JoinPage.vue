<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';
import { acceptInvite } from '@/lib/patients';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { session, ready } = useAuth();

const error = ref('');
let started = false;

async function join() {
  if (started) return;
  started = true;
  try {
    await acceptInvite(String(route.params.token));
    await router.replace('/patients');
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('join.failed');
  }
}

onMounted(() => {
  watch(
    [ready, session],
    ([isReady, s]) => {
      if (!isReady) return;
      if (!s) void router.replace({ path: '/login', query: { redirect: route.fullPath } });
      else void join();
    },
    { immediate: true },
  );
});
</script>

<template>
  <q-page class="flex flex-center">
    <q-card style="width: 360px; max-width: 92vw">
      <q-card-section class="text-center">
        <template v-if="!error">
          <q-spinner size="32px" />
          <div class="q-mt-sm" data-test="joining">{{ t('join.joining') }}</div>
        </template>
        <template v-else>
          <q-banner class="bg-negative text-white" rounded data-test="error">{{ error }}</q-banner>
          <q-btn flat no-caps class="q-mt-md" :label="t('join.goToPatients')" to="/patients" />
        </template>
      </q-card-section>
    </q-card>
  </q-page>
</template>
