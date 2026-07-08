<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const q = reactive({ q: '', status: '', support: '' })
const { data } = await useAsyncData('clients', () =>
  useApi()('/clients', { query: { q: q.q || undefined, status: q.status || undefined, support: q.support || undefined } }),
  { watch: [q] })
</script>
<template>
  <div>
    <h1>Клиенты</h1>
    <div class="filters">
      <input v-model="q.q" placeholder="Поиск…" />
      <select v-model="q.status"><option value="">Все статусы</option><option value="active">Активные</option><option value="on_hold">На паузе</option><option value="archive">Архив</option></select>
      <label><input type="checkbox" :checked="q.support==='yes'" @change="q.support = q.support==='yes'?'':'yes'"> На сопровождении</label>
    </div>
    <table>
      <thead><tr><th>Клиент</th><th>Менеджер</th><th>Сделок</th><th>Сумма</th><th>Статус</th></tr></thead>
      <tbody>
        <tr v-for="c in data?.items" :key="c.id" @click="navigateTo(`/clients/${c.id}`)">
          <td>{{ c.name }} <b v-if="c.onSupport">· сопровождение</b></td>
          <td>{{ c.manager }}</td><td>{{ c.dealsCount }}</td><td>{{ c.dealsSum.toLocaleString('ru-RU') }} ₽</td><td>{{ c.status }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
