<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { data } = await useAsyncData('clients-count', () => useApi()('/clients'))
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
        <div class="k-val">{{ data?.items?.length ?? 0 }}</div>
        <div class="k-sub"><NuxtLink to="/clients">Перейти к клиентам →</NuxtLink></div>
      </div>
    </div>
  </div>
</template>
