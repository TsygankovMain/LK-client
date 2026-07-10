<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()

// GET /api/commission → { items:[{ dealId, title, base, ratePct, amount, status }], kpis:{ expected, accrued, paid } }
// Финансовый блок: не-финансовая роль получает 403 → error. Показываем карточку «Нет доступа к финансам».
const { data, error } = await useAsyncData('commission', () => useApi()('/commission'))
const noAccess = computed(() => !!error.value || !data.value)

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }

// Статусы начислений: expected→«Ожидается» (amber), accrued→«Начислено» (blue).
// Совпадает с общей картой useBadges, поэтому переиспользуем её.
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Вознаграждение</h1>
        <div class="page-sub">Начисления по сделкам · расчёт по ставке организации</div>
      </div>
    </div>

    <div v-if="noAccess" class="card">
      <div class="empty">Нет доступа к финансам</div>
    </div>

    <template v-else>
      <div class="grid cols-3" style="margin-bottom:16px">
        <div class="card kpi">
          <div class="k-label">Ожидается</div>
          <div class="k-val">{{ money(data?.kpis?.expected) }}</div>
          <div class="k-sub">по незавершённым сделкам</div>
        </div>
        <div class="card kpi">
          <div class="k-label">Начислено</div>
          <div class="k-val">{{ money(data?.kpis?.accrued) }}</div>
          <div class="k-sub">по выигранным сделкам</div>
        </div>
        <div class="card kpi">
          <div class="k-label">Выплачено</div>
          <div class="k-val">{{ money(data?.kpis?.paid) }}</div>
          <div class="k-sub">подтверждённые выплаты</div>
        </div>
      </div>

      <div class="card">
        <table>
          <thead>
            <tr>
              <th>Сделка</th>
              <th class="right">База</th>
              <th class="right">Ставка</th>
              <th class="right">Вознаграждение</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in data?.items" :key="a.dealId" @click="navigateTo(`/deals/${a.dealId}`)">
              <td class="t-strong">{{ a.title }}</td>
              <td class="right num">{{ money(a.base) }}</td>
              <td class="right num">{{ a.ratePct }}%</td>
              <td class="right num t-strong">{{ money(a.amount) }}</td>
              <td><span class="badge" :class="badge(a.status).cls">{{ badge(a.status).label }}</span></td>
            </tr>
          </tbody>
        </table>
        <div v-if="data?.items && !data.items.length" class="empty">Начислений нет</div>
      </div>
    </template>
  </div>
</template>
