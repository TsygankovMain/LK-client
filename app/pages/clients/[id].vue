<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const id = useRoute().params.id
const { data } = await useAsyncData(`client-${id}`, () => useApi()(`/clients/${id}`))
</script>
<template>
  <div v-if="data">
    <h1>{{ data.client.name }}</h1>
    <p>ИНН {{ data.client.inn }} · менеджер {{ data.client.manager }} · сделок {{ data.client.dealsCount }}</p>
    <h3>Контактные лица</h3>
    <p v-if="!data.contacts.length">Показ контактов не разрешён (П4).</p>
    <ul><li v-for="(ct,i) in data.contacts" :key="i">{{ ct.name }} — {{ ct.role }} — {{ ct.phone }}</li></ul>
  </div>
</template>
