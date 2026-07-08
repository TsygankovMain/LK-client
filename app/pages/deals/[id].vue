<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const id = useRoute().params.id
const { data } = await useAsyncData(`deal-${id}`, () => useApi()(`/deals/${id}`))

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function fmtDate(v?: string | null) { return v ? String(v).slice(0, 10) : '—' }

// stageHistory is only seeded for a few demo deals; synthesize a minimal
// 2-step timeline for the rest, mirroring demo/index.html's openDeal() fallback.
const history = computed<{ date: string; title: string; done: string }[]>(() => {
  const d = data.value?.deal
  if (!d) return []
  if (Array.isArray(d.stageHistory) && d.stageHistory.length) return d.stageHistory
  return [
    { date: fmtDate(d.createdAt), title: 'Новая', done: 'done' },
    { date: fmtDate(d.planClose), title: 'В работе', done: d.stage === 'progress' ? '' : 'done' },
  ]
})
</script>
<template>
  <div v-if="data">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ data.deal.title }}</h1>
        <div class="page-sub">{{ data.deal.clientName }}</div>
      </div>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:14px">
      <span class="badge" :class="badge(data.deal.stage).cls">{{ badge(data.deal.stage).label }}</span>
      <span class="badge" :class="badge(data.deal.pay).cls">{{ badge(data.deal.pay).label }}</span>
      <span class="badge" :class="badge(data.deal.commStatus).cls">{{ badge(data.deal.commStatus).label }}</span>
    </div>
    <div class="grid cols-2">
      <div class="card card-pad">
        <div class="section-t">Параметры сделки</div>
        <div class="kv">
          <div class="k">Клиент</div><div class="t-strong">{{ data.deal.clientName }}</div>
          <div class="k">Сумма</div><div class="num">{{ money(data.deal.sum) }}</div>
          <div class="k">Ответственный</div><div>{{ data.deal.manager }}</div>
          <div class="k">Создана</div><div>{{ fmtDate(data.deal.createdAt) }}</div>
          <div class="k">План закрытия</div><div>{{ fmtDate(data.deal.planClose) }}</div>
          <div class="k">Факт закрытия</div><div>{{ fmtDate(data.deal.factClose) }}</div>
        </div>
      </div>
      <div class="card card-pad">
        <div class="section-t">История стадий</div>
        <div class="timeline">
          <div class="tl-item" :class="h.done" v-for="(h, i) in history" :key="i">
            <div class="tl-date">{{ h.date }}</div>
            <div class="tl-title">{{ h.title }}</div>
          </div>
        </div>
      </div>
    </div>
    <div v-if="data.accrual" class="card card-pad" style="margin-top:16px">
      <div class="section-t">Вознаграждение</div>
      <div class="calc">
        <div class="calc-row"><span>Формула</span><span class="t-strong">{{ data.accrual.formula }}</span></div>
        <div class="calc-row"><span>База расчёта</span><span class="num">{{ money(data.accrual.base) }}</span></div>
        <div class="calc-row"><span>Ставка</span><span>{{ data.accrual.rate }}</span></div>
        <div class="calc-row total">
          <span>К начислению</span>
          <span>{{ money(data.accrual.amount) }} <span class="badge" :class="badge(data.accrual.status).cls">{{ badge(data.accrual.status).label }}</span></span>
        </div>
      </div>
      <div style="margin-top:10px"><NuxtLink :to="`/commission/${data.accrual.id}`">Открыть начисление →</NuxtLink></div>
    </div>
  </div>
  <div v-else class="empty">Сделка не найдена</div>
</template>
