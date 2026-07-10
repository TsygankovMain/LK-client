<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const q = reactive({ q: '', status: '', support: '' })
const { data } = await useAsyncData('clients', () =>
  useApi()('/clients', { query: { q: q.q || undefined, status: q.status || undefined, support: q.support || undefined } }),
  { watch: [q] })

const STATUS_BADGE: Record<string, [string, string]> = {
  active: ['b-green', 'Активен'],
  on_hold: ['b-amber', 'На паузе'],
  archive: ['b-gray', 'Архив'],
}
function statusBadge(status: string) {
  return STATUS_BADGE[status] || ['b-gray', status]
}
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Клиенты</h1>
        <div class="page-sub">Клиентская база организации</div>
      </div>
    </div>
    <div class="filters">
      <div class="search">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 21l-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"/></svg>
        <input v-model="q.q" placeholder="Поиск по названию…" />
      </div>
      <select class="select" v-model="q.status">
        <option value="">Все статусы</option>
        <option value="active">Активные</option>
        <option value="on_hold">На паузе</option>
        <option value="archive">Архив</option>
      </select>
      <div class="chip" :class="{ active: q.support === 'yes' }" @click="q.support = q.support === 'yes' ? '' : 'yes'">На сопровождении</div>
    </div>
    <div class="card">
      <table>
        <thead>
          <tr><th>Клиент</th><th>Менеджер</th><th class="right">Сделок</th><th class="right">Сумма</th><th>Статус</th></tr>
        </thead>
        <tbody>
          <tr v-for="c in data?.items" :key="c.id" @click="navigateTo(`/clients/${c.id}`)">
            <td>
              <span class="t-strong">{{ c.name }}</span>
              <span v-if="c.onSupport" class="badge b-violet" style="margin-left:6px">сопровождение</span>
            </td>
            <td>{{ c.manager }}</td>
            <td class="right num">{{ c.dealsCount }}</td>
            <td class="right num">{{ (c.dealsSum ?? 0).toLocaleString('ru-RU') }} ₽</td>
            <td><span class="badge" :class="statusBadge(c.status)[0]">{{ statusBadge(c.status)[1] }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
