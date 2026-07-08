<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const id = useRoute().params.id
const { data, error } = await useAsyncData(`payout-${id}`, () => useApi()(`/payouts/${id}`))

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function fmtDate(v?: string | null) { return v ? String(v).slice(0, 10) : '—' }
</script>
<template>
  <div>
    <div v-if="error" class="card">
      <div class="empty">Раздел недоступен для вашей роли</div>
    </div>
    <div v-else-if="data">
      <div class="page-head">
        <div>
          <h1 class="page-title">Выплата {{ data.payout.number }}</h1>
          <div class="page-sub">Период {{ data.payout.period }}</div>
        </div>
      </div>
      <div style="margin-bottom:14px">
        <span class="badge" :class="badge(data.payout.status).cls">{{ badge(data.payout.status).label }}</span>
      </div>
      <div class="card card-pad">
        <div class="section-t">Основное</div>
        <div class="kv">
          <div class="k">Период</div><div>{{ data.payout.period }}</div>
          <div class="k">Способ</div><div>{{ data.payout.method }}</div>
          <div class="k">Дата</div><div>{{ fmtDate(data.payout.date) }}</div>
          <div class="k">Подтверждающий документ</div><div>{{ data.payout.doc || '—' }}</div>
        </div>
      </div>
      <div class="card" style="margin-top:16px">
        <div class="card-h"><h3>Состав выплаты</h3></div>
        <table>
          <thead>
            <tr><th>Сделка</th><th>Клиент</th><th>Период</th><th class="right">Сумма</th></tr>
          </thead>
          <tbody>
            <tr v-for="it in data.items" :key="it.id" @click="navigateTo(`/commission/${it.id}`)">
              <td class="t-strong">{{ it.dealTitle }}</td>
              <td>{{ it.clientName }}</td>
              <td>{{ it.period }}</td>
              <td class="right num">{{ money(it.amount) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr><td colspan="3" class="right t-strong">Итого</td><td class="right num t-strong">{{ money(data.payout.amount) }}</td></tr>
          </tfoot>
        </table>
      </div>
    </div>
    <div v-else class="empty">Выплата не найдена</div>
  </div>
</template>
