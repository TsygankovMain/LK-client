<script setup lang="ts">
const { state, refresh } = useSession()
await refresh()
if (!state.value?.user) await navigateTo('/login')
async function logout() { await useApi()('/auth/logout', { method: 'POST' }); await navigateTo('/login') }

const route = useRoute()

// Snapshot sync control (header). Load last-sync metadata once mounted.
const { meta, syncing, status, lastSyncLabel, run: runSync, refresh: refreshSync } = useSync()
onMounted(() => { refreshSync() })
const syncIndClass = computed(() => {
  if (status.value) return status.value.type === 'ok' ? 'ok' : 'err'
  if (!meta.value) return 'muted'
  return meta.value.ok ? 'ok' : 'err'
})
const syncIndText = computed(() => {
  if (status.value) return status.value.text
  if (!meta.value) return 'ещё не синхронизировано'
  return `Обновлено: ${lastSyncLabel.value}`
})

// Глобальный чат поддержки (Открытая линия) — плавающая панель на всех экранах.
// Живёт в layout, поэтому переписка не перезагружается при переходах между экранами.
// iframe монтируется лениво при первом открытии и остаётся смонтированным.
const chatUrl = String(useRuntimeConfig().public.olChatUrl || '')
const chatOpen = ref(false)
const chatLoaded = ref(false)
function toggleChat() {
  chatOpen.value = !chatOpen.value
  if (chatOpen.value) chatLoaded.value = true
}

const ROLE_LABEL: Record<string, string> = {
  owner: 'Владелец', agent: 'Агент', manager: 'Менеджер', accountant: 'Бухгалтер',
  viewer: 'Наблюдатель', client: 'Клиент',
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
const sectionTitle = computed(() => {
  if (route.path.startsWith('/clients')) return 'Клиенты'
  if (route.path.startsWith('/deals')) return 'Сделки'
  if (route.path.startsWith('/commission')) return 'Вознаграждение'
  if (route.path.startsWith('/payouts')) return 'Выплаты'
  return 'Дашборд'
})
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
      <NuxtLink to="/deals" class="nav-item" :class="{ active: route.path.startsWith('/deals') }">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18M3 7l2-3h14l2 3M3 7v12a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V7M9 11a3 3 0 0 0 6 0"/></svg>
        <span>Сделки</span>
      </NuxtLink>
      <NuxtLink to="/commission" class="nav-item" :class="{ active: route.path.startsWith('/commission') }">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        <span>Вознаграждение</span>
      </NuxtLink>
      <NuxtLink to="/payouts" class="nav-item" :class="{ active: route.path.startsWith('/payouts') }">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h3v-4h-3z"/></svg>
        <span>Выплаты</span>
      </NuxtLink>
    </aside>
    <main class="main">
      <div class="topbar">
        <div class="crumbs"><b>{{ orgName }}</b> · {{ sectionTitle }}</div>
        <div class="top-spacer"></div>
        <div class="sync-box">
          <button class="btn btn-ghost sync-btn" :disabled="syncing" @click="runSync">
            <svg class="ic-sync" :class="{ spin: syncing }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"/></svg>
            <span>{{ syncing ? 'Синхронизация…' : 'Синхронизировать' }}</span>
          </button>
          <div class="sync-ind" :class="syncIndClass">{{ syncIndText }}</div>
        </div>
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

    <!-- Глобальный чат поддержки — на всех экранах -->
    <div v-if="chatUrl" class="chatw">
      <transition name="chatw-pop">
        <div v-show="chatOpen" class="chatw-panel">
          <div class="chatw-head">
            <div class="chatw-title"><span class="chatw-dot"></span> Чат поддержки</div>
            <div class="chatw-acts">
              <a :href="chatUrl" target="_blank" rel="noopener" class="chatw-ico" title="Открыть в новой вкладке" aria-label="Открыть в новой вкладке">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg>
              </a>
              <button class="chatw-ico" title="Свернуть" aria-label="Свернуть" @click="chatOpen = false">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          </div>
          <iframe v-if="chatLoaded" :src="chatUrl" class="chatw-frame" title="Чат поддержки" allow="microphone; camera; autoplay; clipboard-write; fullscreen"></iframe>
        </div>
      </transition>
      <button class="chatw-fab" :class="{ open: chatOpen }" @click="toggleChat" :aria-label="chatOpen ? 'Свернуть чат' : 'Открыть чат поддержки'">
        <svg v-if="!chatOpen" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
  </div>
</template>
<style scoped>
.sync-box{display:flex;align-items:center;gap:10px}
.sync-btn{padding:8px 12px;font-size:13px}
.sync-btn:disabled{opacity:.6;cursor:default}
.ic-sync{width:15px;height:15px}
.ic-sync.spin{animation:sync-spin .8s linear infinite;transform-origin:50% 50%}
@keyframes sync-spin{to{transform:rotate(360deg)}}
.sync-ind{font-size:12px;color:var(--faint);white-space:nowrap}
.sync-ind.ok{color:var(--green)}
.sync-ind.err{color:var(--red)}
.sync-ind.muted{color:var(--faint)}
@media (max-width:980px){.sync-ind{display:none}.sync-btn span{display:none}}

/* --- Глобальный чат-виджет --- */
.chatw{position:fixed;right:22px;bottom:22px;z-index:60;display:flex;flex-direction:column;align-items:flex-end;gap:12px}
.chatw-fab{
  width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;
  background:var(--primary);color:#fff;display:grid;place-items:center;
  box-shadow:var(--shadow-lg);transition:transform .15s ease,background .15s ease;
}
.chatw-fab:hover{transform:translateY(-2px)}
.chatw-fab.open{background:var(--gray)}
.chatw-panel{
  width:380px;height:min(560px,calc(100vh - 130px));
  background:var(--surface);border:1px solid var(--border);border-radius:16px;
  box-shadow:var(--shadow-lg);overflow:hidden;display:flex;flex-direction:column;
}
.chatw-head{
  display:flex;align-items:center;justify-content:space-between;gap:12px;
  padding:11px 14px;background:var(--surface-2);border-bottom:1px solid var(--border);
}
.chatw-title{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}
.chatw-dot{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 0 3px var(--green-soft)}
.chatw-acts{display:flex;align-items:center;gap:4px}
.chatw-ico{
  width:30px;height:30px;border:0;background:transparent;border-radius:8px;cursor:pointer;
  display:grid;place-items:center;color:var(--muted);text-decoration:none;
}
.chatw-ico:hover{background:var(--surface);color:var(--text)}
.chatw-frame{flex:1;width:100%;border:0;background:#fff}
.chatw-pop-enter-active,.chatw-pop-leave-active{transition:opacity .18s ease,transform .18s ease}
.chatw-pop-enter-from,.chatw-pop-leave-to{opacity:0;transform:translateY(10px) scale(.98)}
@media (max-width:520px){
  .chatw{right:14px;bottom:14px}
  .chatw-panel{width:calc(100vw - 28px);height:min(70vh,calc(100vh - 120px))}
}
</style>
