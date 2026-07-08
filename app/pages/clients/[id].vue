<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const id = useRoute().params.id
const { data } = await useAsyncData(`client-${id}`, () => useApi()(`/clients/${id}`))

const STATUS_BADGE: Record<string, [string, string]> = {
  active: ['b-green', 'Активен'],
  on_hold: ['b-amber', 'На паузе'],
  archive: ['b-gray', 'Архив'],
}
function statusBadge(status: string) {
  return STATUS_BADGE[status] || ['b-gray', status]
}
</script>
<template>
  <div v-if="data">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ data.client.name }}</h1>
      </div>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:14px">
      <span class="badge" :class="statusBadge(data.client.status)[0]">{{ statusBadge(data.client.status)[1] }}</span>
    </div>
    <div class="card card-pad">
      <div class="section-t">Основное</div>
      <div class="kv">
        <div class="k">Тип</div><div>{{ data.client.kind }}</div>
        <div class="k">ИНН</div><div>{{ data.client.inn }}</div>
        <div class="k">Менеджер</div><div>{{ data.client.manager }}</div>
        <div class="k">Сделок</div><div>{{ data.client.dealsCount }}</div>
        <div class="k">Сумма</div><div>{{ (data.client.dealsSum ?? 0).toLocaleString('ru-RU') }} ₽</div>
      </div>
      <div class="section-t">Контактные лица</div>
      <template v-if="data.contacts.length">
        <div class="feed-item" v-for="(ct, i) in data.contacts" :key="i">
          <div class="feed-ic" style="background:#eaf1ff;color:#2563eb">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>
          </div>
          <div>
            <div class="feed-t">{{ ct.name }}</div>
            <div class="feed-s">{{ ct.role }} · {{ ct.phone }}</div>
          </div>
        </div>
      </template>
      <p v-else class="t-muted">Показ контактов не разрешён (П4).</p>
    </div>
  </div>
</template>
