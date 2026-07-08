<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const q = reactive({ q: '', stage: '', pay: '' })
const { data } = await useAsyncData('deals', () =>
  useApi()('/deals', { query: { q: q.q || undefined, stage: q.stage || undefined, pay: q.pay || undefined } }),
  { watch: [q] })

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function fmtDate(v?: string | null) { return v ? String(v).slice(0, 10) : '—' }
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Сделки</h1>
        <div class="page-sub">Реестр сделок по клиентам организации</div>
      </div>
    </div>
    <div class="filters">
      <div class="search">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 21l-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"/></svg>
        <input v-model="q.q" placeholder="Поиск по сделке…" />
      </div>
      <select class="select" v-model="q.stage">
        <option value="">Все стадии</option>
        <option value="progress">В работе</option>
        <option value="won">Выиграна</option>
        <option value="lost">Проиграна</option>
      </select>
      <select class="select" v-model="q.pay">
        <option value="">Любая оплата</option>
        <option value="paid">Оплачена</option>
        <option value="partial">Частично</option>
        <option value="unpaid">Не оплачена</option>
      </select>
    </div>
    <div class="card">
      <table>
        <thead>
          <tr><th>Сделка</th><th>Клиент</th><th>Стадия</th><th>Оплата</th><th class="right">Сумма</th><th>Закрытие</th><th>Вознагр.</th></tr>
        </thead>
        <tbody>
          <tr v-for="d in data?.items" :key="d.id" @click="navigateTo(`/deals/${d.id}`)">
            <td class="t-strong">{{ d.title }}</td>
            <td>{{ d.clientName }}</td>
            <td><span class="badge" :class="badge(d.stage).cls">{{ badge(d.stage).label }}</span></td>
            <td><span class="badge" :class="badge(d.pay).cls">{{ badge(d.pay).label }}</span></td>
            <td class="right num">{{ money(d.sum) }}</td>
            <td class="t-muted">{{ fmtDate(d.factClose || d.planClose) }}</td>
            <td><span class="badge" :class="badge(d.commStatus).cls">{{ badge(d.commStatus).label }}</span></td>
          </tr>
        </tbody>
      </table>
      <div v-if="data?.items && !data.items.length" class="empty">Ничего не найдено по заданным фильтрам</div>
    </div>
  </div>
</template>
