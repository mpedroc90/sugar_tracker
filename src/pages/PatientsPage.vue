<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';
import { createInvite, createPatient, inviteUrl, listPatients, type Patient } from '@/lib/patients';

const router = useRouter();
const { session, ready } = useAuth();

const patients = ref<Patient[]>([]);
const loading = ref(true);
const error = ref('');
const newName = ref('');
const creating = ref(false);
const links = ref<Record<string, string>>({});
const inviting = ref<string | null>(null);
const copied = ref<string | null>(null);
const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

async function load() {
  loading.value = true;
  error.value = '';
  try {
    patients.value = await listPatients();
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not load patients';
  } finally {
    loading.value = false;
  }
}

async function add() {
  const name = newName.value.trim();
  if (!name) return;
  creating.value = true;
  error.value = '';
  try {
    await createPatient(name);
    newName.value = '';
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not create patient';
  } finally {
    creating.value = false;
  }
}

async function invite(p: Patient) {
  inviting.value = p.id;
  error.value = '';
  try {
    links.value[p.id] = inviteUrl(await createInvite(p.id));
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not create invite';
  } finally {
    inviting.value = null;
  }
}

async function copy(id: string) {
  const link = links.value[id];
  if (!link) return;
  await navigator.clipboard.writeText(link);
  copied.value = id;
  setTimeout(() => {
    if (copied.value === id) copied.value = null;
  }, 2000);
}

async function share(p: Patient) {
  const link = links.value[p.id];
  if (link) await navigator.share({ title: 'Sugar Tracker', text: `Join ${p.name}`, url: link });
}

onMounted(() => {
  watch(
    [ready, session],
    ([isReady, s]) => {
      if (!isReady) return;
      if (!s) void router.replace({ path: '/login', query: { redirect: '/patients' } });
      else void load();
    },
    { immediate: true },
  );
});
</script>

<template>
  <q-page class="q-pa-md">
    <div class="patients column q-gutter-md">
      <div class="text-h6">Patients</div>

      <q-form class="row q-gutter-sm no-wrap" @submit.prevent="add">
        <q-input
          v-model="newName"
          label="New patient name"
          outlined
          dense
          class="col"
          data-test="new-name"
        />
        <q-btn
          type="submit"
          color="primary"
          label="Add"
          :loading="creating"
          :disable="!newName.trim()"
          data-test="add"
        />
      </q-form>

      <q-banner v-if="error" class="bg-negative text-white" rounded data-test="error">
        {{ error }}
      </q-banner>

      <q-spinner v-if="loading" />
      <div v-else-if="patients.length === 0" class="text-grey-7" data-test="empty">
        No patients yet. Add one above, or open an invite link someone sent you.
      </div>

      <q-card v-for="p in patients" :key="p.id" flat bordered data-test="patient">
        <q-card-section>
          <div class="row items-center no-wrap">
            <div class="text-subtitle1 col">{{ p.name }}</div>
            <q-btn
              flat
              no-caps
              label="Settings"
              :to="`/patients/${p.id}/settings`"
              data-test="settings"
            />
            <q-btn
              flat
              no-caps
              color="primary"
              label="Invite"
              :loading="inviting === p.id"
              data-test="invite"
              @click="invite(p)"
            />
          </div>
          <div v-if="links[p.id]" class="q-mt-sm">
            <q-input
              :model-value="links[p.id]"
              readonly
              outlined
              dense
              label="Invite link (valid 7 days)"
              data-test="link"
            >
              <template #append>
                <q-btn
                  flat
                  dense
                  no-caps
                  :label="copied === p.id ? 'Copied' : 'Copy'"
                  @click="copy(p.id)"
                />
                <q-btn v-if="canShare" flat dense no-caps label="Share" @click="share(p)" />
              </template>
            </q-input>
          </div>
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<style scoped>
.patients {
  max-width: 560px;
  margin: 0 auto;
}
</style>
