<script setup lang="ts">
const { state, refresh } = useSession()
await refresh()
if (!state.value?.user) await navigateTo('/login')
async function logout() { await useApi()('/auth/logout', { method: 'POST' }); await navigateTo('/login') }

const route = useRoute()

const ROLE_LABEL: Record<string, string> = {
  owner: 'Владелец', manager: 'Менеджер', accountant: 'Бухгалтер', viewer: 'Наблюдатель',
  client_owner: 'Владелец (клиент)', client_manager: 'Менеджер (клиент)', client_viewer: 'Наблюдатель (клиент)',
}

const orgName = computed(() => {
  const ctx = state.value?.context
  const memberships = state.value?.memberships as Array<{ orgId: string; orgName: string }> | undefined
  return memberships?.find(m => m.orgId === ctx?.orgId)?.orgName || ''
})
const roleLabel = computed(() => {
  const role = state.value?.context?.role
  return (role && ROLE_LABEL[role]) || role || ''
})
const sectionTitle = computed(() => route.path.startsWith('/clients') ? 'Клиенты' : 'Дашборд')
const initials = computed(() => {
  const name = (state.value?.user?.fullName as string) || ''
  return name.trim().split(/\s+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2)
})
</script>
<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="sb-logo">
        <div class="brand-badge">ЛК</div>
        <div>
          <div class="brand-name">Личный кабинет</div>
          <div class="brand-sub">Агентский кабинет</div>
        </div>
      </div>
      <div class="sb-section">Меню</div>
      <NuxtLink to="/" class="nav-item" :class="{ active: route.path === '/' }">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
        <span>Дашборд</span>
      </NuxtLink>
      <NuxtLink to="/clients" class="nav-item" :class="{ active: route.path.startsWith('/clients') }">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>
        <span>Клиенты</span>
      </NuxtLink>
    </aside>
    <main class="main">
      <div class="topbar">
        <div class="crumbs"><b>{{ orgName }}</b> · {{ sectionTitle }}</div>
        <div class="top-spacer"></div>
        <div class="user-chip">
          <div class="avatar">{{ initials }}</div>
          <div>
            <div class="org-name">{{ state?.user?.fullName }}</div>
            <div class="org-role">{{ roleLabel }}</div>
          </div>
        </div>
        <button class="btn btn-ghost" @click="logout">Выйти</button>
      </div>
      <div class="content"><slot /></div>
    </main>
  </div>
</template>
