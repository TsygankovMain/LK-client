<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { data } = await useAsyncData('clients-count', () => useApi()('/clients'))
</script>
<template>
  <div>
    <h1>Дашборд</h1>
    <p>Клиентов: {{ data?.items?.length ?? 0 }}</p>
    <NuxtLink to="/clients">Перейти к клиентам →</NuxtLink>
  </div>
</template>
