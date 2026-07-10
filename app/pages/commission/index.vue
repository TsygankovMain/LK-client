<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { badge } = useBadges()
const q = reactive({ status: '', period: '' })
const { data, error } = await useAsyncData('commission', () =>
  useApi()('/commission', { query: { status: q.status || undefined, period: q.period || undefined } }),
  { watch: [q] })

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function toggleStatus(s: string) { q.status = q.status === s ? '' : s }

const STATUS_CHIPS: [string, string][] = [
  ['expected', 'Ожидается'], ['accrued', 'Начислено'], ['confirmed', 'Подтверждено'],
  ['paid', 'Выплачено'], ['rejected', 'Отклонено'], ['adjusted', 'Скорректировано'],
]
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Вознаграждение</h1>
        <div class="page-sub">Реестр начислений · расчёт по снапшотам формул</div>
      </div>
    </div>

    <div v-if="error" class="card">
      <div class="empty">Нет доступа к финансам</div>
    </div>
    <template v-else>
      <div class="grid cols-3" style="margin-bottom:16px">
        <div class="card kpi">
          <div class="k-label">Ожидается</div>
          <div class="k-val">{{ money(data?.kpis?.expected) }}</div>
          <div class="k-sub">по незавершённым оплатам</div>
        </div>
        <div class="card kpi">
          <div class="k-label">Начислено и подтверждено</div>
          <div class="k-val">{{ money(data?.kpis?.accruedConfirmed) }}</div>
          <div class="k-sub">готово к выплате</div>
        </div>
        <div class="card kpi">
          <div class="k-label">Выплачено за период</div>
          <div class="k-val">{{ money(data?.kpis?.paid) }}</div>
          <div class="k-sub">подтверждённые выплаты</div>
        </div>
      </div>

      <div class="filters">
        <div
          v-for="[key, label] in STATUS_CHIPS" :key="key"
          class="chip" :class="{ active: q.status === key }"
          @click="toggleStatus(key)">{{ label }}</div>
        <select class="select" v-model="q.period">
          <option value="">Все периоды</option>
          <option value="2026-03">Март 2026</option>
          <option value="2026-05">Май 2026</option>
          <option value="2026-06">Июнь 2026</option>
        </select>
      </div>

      <div class="card">
        <table>
          <thead>
            <tr><th>Период</th><th>Сделка</th><th>Клиент</th><th>Тип / формула</th><th class="right">База</th><th class="right">Сумма</th><th>Статус</th></tr>
          </thead>
          <tbody>
            <tr v-for="a in data?.items" :key="a.id" @click="navigateTo(`/commission/${a.id}`)">
              <td>{{ a.period }}</td>
              <td class="t-strong">{{ a.dealTitle }}</td>
              <td>{{ a.clientName }}</td>
              <td>{{ a.type }}<div class="t-muted">{{ a.formula }}</div></td>
              <td class="right num">{{ money(a.base) }}</td>
              <td class="right num t-strong">{{ money(a.amount) }}</td>
              <td><span class="badge" :class="badge(a.status).cls">{{ badge(a.status).label }}</span></td>
            </tr>
          </tbody>
        </table>
        <div v-if="data?.items && !data.items.length" class="empty">Ничего не найдено по заданным фильтрам</div>
      </div>
    </template>
  </div>
</template>
