<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const { data, error } = await useAsyncData('payouts', () => useApi()('/payouts'))

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function fmtDate(v?: string | null) { return v ? String(v).slice(0, 10) : '—' }
function exportCsv() { alert('Демо: экспорт реестра выплат в CSV (ft-06)') }
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Выплаты</h1>
        <div class="page-sub">Реестр выплат и их состав</div>
      </div>
      <div class="top-spacer"></div>
      <button class="btn btn-ghost" @click="exportCsv">
        <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
        Экспорт CSV
      </button>
    </div>

    <div v-if="error" class="card">
      <div class="empty">Раздел недоступен для вашей роли</div>
    </div>
    <template v-else>
      <div class="card">
        <table>
          <thead>
            <tr><th>Номер</th><th>Период</th><th>Способ</th><th>Дата</th><th class="right">Сумма</th><th>Статус</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in data?.items" :key="p.id" @click="navigateTo(`/payouts/${p.id}`)">
              <td class="t-strong">{{ p.number }}</td>
              <td>{{ p.period }}</td>
              <td>{{ p.method }}</td>
              <td class="t-muted">{{ fmtDate(p.date) }}</td>
              <td class="right num t-strong">{{ money(p.amount) }}</td>
              <td><span class="badge" :class="badge(p.status).cls">{{ badge(p.status).label }}</span></td>
            </tr>
          </tbody>
        </table>
        <div v-if="data?.items && !data.items.length" class="empty">Выплат пока нет</div>
      </div>
      <div class="legend" style="margin-top:12px">
        Статусы:
        <span class="badge" :class="badge('draft').cls">{{ badge('draft').label }}</span>
        <span class="badge" :class="badge('in_registry').cls">{{ badge('in_registry').label }}</span>
        <span class="badge" :class="badge('sent').cls">{{ badge('sent').label }}</span>
        <span class="badge" :class="badge('confirmed').cls">{{ badge('confirmed').label }}</span>
      </div>
    </template>
  </div>
</template>
