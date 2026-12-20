<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/lib/auth';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();

// Only follow same-app paths, never external URLs.
const redirectTarget = (): string => {
  const r = route.query.redirect;
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/';
};
const { signIn, signUp } = useAuth();

const mode = ref<'signin' | 'signup'>('signin');
const email = ref('');
const password = ref('');
const loading = ref(false);
const error = ref('');
const info = ref('');

async function submit() {
  loading.value = true;
  error.value = '';
  info.value = '';
  try {
    if (mode.value === 'signin') {
      const { error: err } = await signIn(email.value, password.value);
      if (err) throw err;
      await router.push(redirectTarget());
    } else {
      const { data, error: err } = await signUp(email.value, password.value);
      if (err) throw err;
      if (data.session) await router.push(redirectTarget());
      else info.value = t('login.checkEmail');
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('login.wrong');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <q-page class="flex flex-center">
    <q-card style="width: 360px; max-width: 92vw">
      <q-form @submit.prevent="submit">
        <q-card-section>
          <div class="text-h6">
            {{ mode === 'signin' ? t('login.signInTitle') : t('login.createAccount') }}
          </div>
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <q-input
            v-model="email"
            type="email"
            :label="t('login.email')"
            autocomplete="email"
            required
            outlined
          />
          <q-input
            v-model="password"
            type="password"
            :label="t('login.password')"
            :autocomplete="mode === 'signin' ? 'current-password' : 'new-password'"
            minlength="6"
            required
            outlined
          />
          <q-banner v-if="error" class="bg-negative text-white" rounded>{{ error }}</q-banner>
          <q-banner v-if="info" class="bg-positive text-white" rounded>{{ info }}</q-banner>
        </q-card-section>
        <q-card-actions vertical class="q-px-md q-pb-md">
          <q-btn
            type="submit"
            color="primary"
            :label="mode === 'signin' ? t('login.signInTitle') : t('login.signUp')"
            :loading="loading"
          />
          <q-btn
            flat
            no-caps
            :label="mode === 'signin' ? t('login.noAccount') : t('login.haveAccount')"
            @click="mode = mode === 'signin' ? 'signup' : 'signin'"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-page>
</template>
