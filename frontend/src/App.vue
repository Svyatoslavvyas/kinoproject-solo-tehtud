<template>
  <v-app>
    <Navbar />
    <Suspense>
      <router-view v-slot="{ Component }">
        <component :is="Component" />
      </router-view>
    </Suspense>
  </v-app>
</template>

<script setup>
  import Navbar from '@/components/Navbar.vue'
</script>
