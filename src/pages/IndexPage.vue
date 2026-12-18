<template>
  <q-page class="flex flex-center">
    <div class="column items-center text-center q-pa-md">
      <q-icon name="bloodtype" size="64px" color="primary" />
      <h1 class="text-h5 q-my-md" data-test="home-title">{{ title }}</h1>
      <p class="text-body1 text-grey-8">Placeholder home page. Glucose tracking coming soon.</p>
    </div>
  </q-page>
</template>

<script setup lang="ts">
const title = 'Welcome to Sugar Tracker';
</script>
