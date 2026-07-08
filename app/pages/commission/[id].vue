<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const id = useRoute().params.id
const { data, error } = await useAsyncData(`commission-${id}`, () => useApi()(`/commission/${id}`))

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
</script>
<template>
  <div>
    <div v-if="error" class="card">
      <div class="empty">Нет доступа к финансам</div>
    </div>
    <div v-else-if="data">
      <div class="page-head">
        <div>
          <h1 class="page-title">Начисление по сделке «{{ data.accrual.dealTitle }}»</h1>
          <div class="page-sub">{{ data.accrual.clientName }} · {{ data.accrual.period }}</div>
        </div>
      </div>
      <div style="margin-bottom:10px">
        <span class="badge" :class="badge(data.accrual.status).cls">{{ badge(data.accrual.status).label }}</span>
      </div>
      <div class="card card-pad">
        <div class="calc">
          <div class="calc-row"><span>Клиент</span><span class="t-strong">{{ data.accrual.clientName }}</span></div>
          <div class="calc-row"><span>Период</span><span>{{ data.accrual.period }}</span></div>
          <div class="calc-row"><span>Событие расчёта</span><span>{{ data.accrual.event }}</span></div>
          <div class="calc-row"><span>Формула (снапшот)</span><span class="t-strong">{{ data.accrual.formula }}</span></div>
          <div class="calc-row"><span>Тип расчёта</span><span>{{ data.accrual.type }}</span></div>
          <div class="calc-row"><span>База расчёта</span><span class="num">{{ money(data.accrual.base) }}</span></div>
          <div class="calc-row"><span>Ставка</span><span>{{ data.accrual.rate }}</span></div>
          <div class="calc-row total"><span>Сумма начисления</span><span>{{ money(data.accrual.amount) }}</span></div>
        </div>

        <template v-if="data.accrual.adjustments?.length">
          <div class="section-t">История корректировок</div>
          <div class="timeline">
            <div
              class="tl-item" v-for="(h, i) in data.accrual.adjustments" :key="i"
              :class="{ done: i < data.accrual.adjustments.length - 1 }">
              <div class="tl-date">{{ h[0] }}</div>
              <div class="tl-title">{{ h[1] }} · <span class="num">{{ h[2] }}</span></div>
            </div>
          </div>
        </template>

        <div v-if="data.accrual.status === 'rejected'" class="note" style="margin-top:14px">
          Начисление отклонено: основание для выплаты отсутствует.
        </div>

        <div style="margin-top:14px;display:flex;gap:8px">
          <NuxtLink class="btn btn-ghost" :to="`/deals/${data.accrual.dealId}`">К сделке</NuxtLink>
        </div>
      </div>
    </div>
    <div v-else class="empty">Начисление не найдено</div>
  </div>
</template>
