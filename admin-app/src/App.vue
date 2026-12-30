<script setup>
import { watch, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { ConfirmSheet, ToastHost } from '@shared-ui';
import { useAuthStore } from './stores/auth.js';
import { useAdminStore } from './stores/admin.js';
import AdminLayout from './components/AdminLayout.vue';

const route = useRoute();
const auth = useAuthStore();
const admin = useAdminStore();

watch(
  () => auth.isAuthenticated,
  (loggedIn) => {
    if (loggedIn) admin.startPolling(45000);
    else admin.clear();
  },
  { immediate: true },
);

onBeforeUnmount(() => admin.stopPolling());
</script>

<template>
  <router-view v-if="route.meta.public" v-slot="{ Component }">
    <Transition name="page" mode="out-in">
      <component :is="Component" />
    </Transition>
  </router-view>
  <AdminLayout v-else>
    <router-view v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" />
      </Transition>
    </router-view>
  </AdminLayout>

  <ConfirmSheet />
  <ToastHost />
</template>
