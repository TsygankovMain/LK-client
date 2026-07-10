<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const { data } = await useAsyncData('dashboard', () => useApi()('/dashboard'))

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function fmtDate(v?: string | null) { return v ? String(v).slice(0, 10) : '—' }

const funnelRows = computed(() => {
  const f = data.value?.funnel
  if (!f) return []
  return [
    { key: 'expected', label: 'Ожидается', value: f.expected, color: 'var(--amber)' },
    { key: 'accrued', label: 'Начислено', value: f.accrued, color: 'var(--blue)' },
    { key: 'paid', label: 'Выплачено', value: f.paid, color: 'var(--green)' },
  ]
})
const funnelMax = computed(() => Math.max(1, ...funnelRows.value.map(f => f.value)))
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Дашборд</h1>
        <div class="page-sub">Сводка по организации</div>
      </div>
    </div>

    <div class="grid kpis">
      <div class="card kpi">
        <div class="k-label">Клиентов</div>
        <div class="k-val">{{ data?.clients ?? 0 }}</div>
        <div class="k-sub"><NuxtLink to="/clients">Перейти к клиентам →</NuxtLink></div>
      </div>
      <div class="card kpi">
        <div class="k-label">Активных сделок</div>
        <div class="k-val">{{ data?.activeDeals ?? 0 }}</div>
        <div class="k-sub"><NuxtLink to="/deals">Перейти к сделкам →</NuxtLink></div>
      </div>
      <div class="card kpi">
        <div class="k-label">Начислено к выплате</div>
        <div class="k-val">{{ data?.funnel ? money(data.funnel.accrued) : '—' }}</div>
        <div class="k-sub">{{ data?.funnel ? 'начислено и подтверждено' : 'нет доступа к финансам' }}</div>
      </div>
      <div class="card kpi">
        <div class="k-label">Сумма сделок</div>
        <div class="k-val">{{ money(data?.dealsSum) }}</div>
        <div class="k-sub">по сделкам не в статусе «проиграна»</div>
      </div>
    </div>

    <div v-if="data?.funnel" class="card" style="margin-top:16px">
      <div class="card-h">
        <h3>Воронка вознаграждения</h3>
        <div class="top-spacer"></div>
        <NuxtLink to="/commission">Все начисления →</NuxtLink>
      </div>
      <div class="card-pad">
        <div v-for="f in funnelRows" :key="f.key" style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <span class="t-muted">{{ f.label }}</span>
            <span class="t-strong num">{{ money(f.value) }}</span>
          </div>
          <div class="bar"><span :style="{ width: Math.round(f.value / funnelMax * 100) + '%', background: f.color }"></span></div>
        </div>
        <div class="legend" style="margin-top:6px">Расчёт по снапшотам формул · база: сумма / оплата / маржа</div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-h">
        <h3>Сделки в работе</h3>
        <div class="top-spacer"></div>
        <NuxtLink to="/deals">Все сделки →</NuxtLink>
      </div>
      <table v-if="data?.dealsInWork?.length">
        <thead>
          <tr><th>Сделка</th><th>Плановое закрытие</th><th class="right">Сумма</th><th>Стадия</th></tr>
        </thead>
        <tbody>
          <tr v-for="d in data.dealsInWork" :key="d.id" @click="navigateTo(`/deals/${d.id}`)">
            <td class="t-strong">{{ d.title }}</td>
            <td class="t-muted">{{ fmtDate(d.planClose) }}</td>
            <td class="right num">{{ money(d.sum) }}</td>
            <td><span class="badge" :class="badge('progress').cls">{{ badge('progress').label }}</span></td>
          </tr>
        </tbody>
      </table>
      <div v-else class="empty">Нет сделок в работе</div>
    </div>
  </div>
</template>
