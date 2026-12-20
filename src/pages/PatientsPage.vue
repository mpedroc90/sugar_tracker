<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';
import {
  createInvite,
  createPatient,
  deletePatient,
  inviteUrl,
  listPatients,
  type Patient,
} from '@/lib/patients';
import { useSelectedPatient } from '@/lib/selectedPatient';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const router = useRouter();
const { session, ready } = useAuth();
const { forget } = useSelectedPatient();

const patients = ref<Patient[]>([]);
const loading = ref(true);
const error = ref('');
const newName = ref('');
const creating = ref(false);
const links = ref<Record<string, string>>({});
const inviting = ref<string | null>(null);
const copied = ref<string | null>(null);
const toDelete = ref<Patient | null>(null);
const deleting = ref(false);
const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

async function load() {
  loading.value = true;
  error.value = '';
  try {
    patients.value = await listPatients();
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('patients.loadFailed');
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
    error.value = e instanceof Error ? e.message : t('patients.createFailed');
  } finally {
    creating.value = false;
  }
}

async function remove() {
  const p = toDelete.value;
  if (!p) return;
  deleting.value = true;
  error.value = '';
  try {
    await deletePatient(p.id);
    forget(p.id);
    patients.value = patients.value.filter((x) => x.id !== p.id);
    toDelete.value = null;
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('patients.deleteFailed');
    toDelete.value = null;
  } finally {
    deleting.value = false;
  }
}

async function invite(p: Patient) {
  inviting.value = p.id;
  error.value = '';
  try {
    links.value[p.id] = inviteUrl(await createInvite(p.id));
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('patients.inviteFailed');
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
  if (link)
    await navigator.share({
      title: 'Sugar Tracker',
      text: t('patients.shareText', { name: p.name }),
      url: link,
    });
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
      <div class="text-h6">{{ t('patients.title') }}</div>

      <q-form class="row q-gutter-sm no-wrap" @submit.prevent="add">
        <q-input
          v-model="newName"
          :label="t('patients.newName')"
          outlined
          dense
          class="col"
          data-test="new-name"
        />
        <q-btn
          type="submit"
          color="primary"
          :label="t('common.add')"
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
        {{ t('patients.empty') }}
      </div>

      <q-card v-for="p in patients" :key="p.id" flat bordered data-test="patient">
        <q-card-section>
          <div class="row items-center no-wrap">
            <div class="text-subtitle1 col">{{ p.name }}</div>
            <q-btn
              flat
              no-caps
              :label="t('common.settings')"
              :to="`/patients/${p.id}/settings`"
              data-test="settings"
            />
            <q-btn
              flat
              no-caps
              color="primary"
              :label="t('common.invite')"
              :loading="inviting === p.id"
              data-test="invite"
              @click="invite(p)"
            />
            <q-btn
              flat
              no-caps
              color="negative"
              :label="t('common.delete')"
              data-test="delete"
              @click="toDelete = p"
            />
          </div>
          <div v-if="links[p.id]" class="q-mt-sm">
            <q-input
              :model-value="links[p.id]"
              readonly
              outlined
              dense
              :label="t('patients.inviteLink')"
              data-test="link"
            >
              <template #append>
                <q-btn
                  flat
                  dense
                  no-caps
                  :label="copied === p.id ? t('common.copied') : t('common.copy')"
                  @click="copy(p.id)"
                />
                <q-btn
                  v-if="canShare"
                  flat
                  dense
                  no-caps
                  :label="t('common.share')"
                  @click="share(p)"
                />
              </template>
            </q-input>
          </div>
        </q-card-section>
      </q-card>
    </div>

    <q-dialog :model-value="!!toDelete" @update:model-value="toDelete = null">
      <q-card data-test="confirm">
        <q-card-section>
          <div class="text-subtitle1">
            {{ t('patients.deleteTitle', { name: toDelete?.name }) }}
          </div>
          <div class="text-grey-7">
            {{ t('patients.deleteBody') }}
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            flat
            no-caps
            :label="t('common.cancel')"
            data-test="cancel"
            @click="toDelete = null"
          />
          <q-btn
            flat
            no-caps
            color="negative"
            :label="t('common.delete')"
            :loading="deleting"
            data-test="confirm-delete"
            @click="remove"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<style scoped>
.patients {
  max-width: 560px;
  margin: 0 auto;
}
</style>
