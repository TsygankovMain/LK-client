<script setup lang="ts">
const { state, refresh } = useSession()
await refresh()
if (!state.value?.user) await navigateTo('/login')
async function logout() { await useApi()('/auth/logout', { method: 'POST' }); await navigateTo('/login') }
</script>
<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">Личный кабинет</div>
      <NuxtLink to="/">Дашборд</NuxtLink>
      <NuxtLink to="/clients">Клиенты</NuxtLink>
    </aside>
    <main>
      <header class="topbar">
        <span>{{ state?.context?.role }}</span>
        <span>{{ state?.user?.fullName }}</span>
        <button @click="logout">Выйти</button>
      </header>
      <div class="content"><slot /></div>
    </main>
  </div>
</template>
