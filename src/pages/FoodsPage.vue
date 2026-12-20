<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  describeFood,
  detailsOf,
  filterFoods,
  groupBySection,
  loadCatalog,
  topCategories,
  type Catalog,
} from '@/lib/foods';
import { LANGS, foodMessages, useLanguage } from '@/lib/language';

const { lang, setLang } = useLanguage();
const m = computed(() => foodMessages[lang.value]);

const catalog = ref<Catalog>({ categories: [], foods: [] });
const loading = ref(true);
const error = ref('');
const query = ref('');
const categoryId = ref<number | null>(null);

const chips = computed(() => topCategories(catalog.value.categories));
const results = computed(() =>
  filterFoods(catalog.value, {
    query: query.value,
    lang: lang.value,
    categoryId: categoryId.value,
  }),
);
const groups = computed(() => groupBySection(catalog.value, results.value));

async function load() {
  loading.value = true;
  error.value = '';
  try {
    catalog.value = await loadCatalog();
  } catch (e) {
    error.value = e instanceof Error ? e.message : m.value.loadError;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <q-page>
    <div class="foods-controls bg-white q-pa-md q-pb-sm">
      <div class="row items-center no-wrap q-gutter-sm">
        <q-input
          v-model="query"
          :label="m.search"
          outlined
          dense
          clearable
          class="col"
          data-test="search"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-btn-toggle
          :model-value="lang"
          :options="LANGS.map((l) => ({ label: l.toUpperCase(), value: l }))"
          toggle-color="primary"
          dense
          no-caps
          unelevated
          data-test="lang"
          @update:model-value="setLang"
        />
      </div>

      <div class="chips row no-wrap q-mt-sm" data-test="chips">
        <q-chip
          clickable
          :outline="categoryId !== null"
          color="primary"
          :text-color="categoryId === null ? 'white' : 'primary'"
          data-test="chip"
          @click="categoryId = null"
        >
          {{ m.all }}
        </q-chip>
        <q-chip
          v-for="c in chips"
          :key="c.id"
          clickable
          :outline="categoryId !== c.id"
          color="primary"
          :text-color="categoryId === c.id ? 'white' : 'primary'"
          data-test="chip"
          @click="categoryId = categoryId === c.id ? null : c.id"
        >
          {{ c.names[lang] }}
        </q-chip>
      </div>
    </div>

    <q-banner v-if="error" class="bg-negative text-white q-ma-md" rounded data-test="error">
      {{ error }}
    </q-banner>
    <div v-else-if="loading" class="row justify-center q-pa-lg"><q-spinner /></div>
    <div v-else-if="groups.length === 0" class="text-grey-7 q-pa-md" data-test="empty">
      {{ m.empty }}
    </div>

    <q-list v-else separator>
      <template v-for="g in groups" :key="g.category.id">
        <q-item-label header class="bg-grey-2" data-test="section">
          {{ g.category.names[lang] }}
        </q-item-label>
        <q-item v-for="f in g.foods" :key="f.id" data-test="food">
          <q-item-section>
            <q-item-label data-test="food-name">{{ f.names[lang] }}</q-item-label>
            <q-item-label v-if="detailsOf(f, lang).length" caption>
              {{ detailsOf(f, lang).join(' · ') }}
            </q-item-label>
          </q-item-section>
          <q-item-section side top>
            <q-badge
              :color="f.kind === 'free' ? 'grey-7' : 'primary'"
              class="text-weight-medium q-pa-xs"
              data-test="food-value"
            >
              {{ describeFood(f, lang) }}
            </q-badge>
          </q-item-section>
        </q-item>
      </template>
    </q-list>
  </q-page>
</template>

<style scoped>
.foods-controls {
  position: sticky;
  top: 50px;
  z-index: 1;
}
.chips {
  overflow-x: auto;
  scrollbar-width: none;
}
.chips::-webkit-scrollbar {
  display: none;
}
.chips :deep(.q-chip) {
  flex: none;
}
</style>
