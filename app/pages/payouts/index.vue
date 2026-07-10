<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })

// Владелец видит управляющие действия; остальные финансовые роли — только чтение.
const { state } = useSession()
const isOwner = computed(() => state.value?.context?.role === 'owner')

// GET /api/payouts → { items:[{ id, number, period, status, amount, method, date, doc }] }
// Финансовый блок: не-финансовая роль получает 403 → error.
const { data, error, refresh } = await useAsyncData('payouts', () => useApi()('/payouts'))
const noAccess = computed(() => !!error.value || !data.value)

function money(n?: number | null) { return (Number(n) || 0).toLocaleString('ru-RU') + ' ₽' }
function fmtDate(v?: string | null) { return v ? String(v).slice(0, 10) : '—' }

// Канонический код статуса → RU-лейбл + цвет бейджа (локальная карта по ТЗ ft-06;
// useBadges НЕ трогаем — у него другие цвета/лейблы для выплат).
const PAYOUT_STATUS: Record<string, { cls: string; label: string }> = {
  draft:       { cls: 'b-gray',  label: 'Черновик' },
  in_registry: { cls: 'b-amber', label: 'В реестре' },
  sent:        { cls: 'b-blue',  label: 'Отправлено' },
  confirmed:   { cls: 'b-green', label: 'Подтверждено' },
  cancelled:   { cls: 'b-red',   label: 'Отменено' },
}
function payoutBadge(s?: string | null) {
  return PAYOUT_STATUS[s || ''] || { cls: 'b-gray', label: s || '—' }
}

// Маршрут «вперёд» по статусам (owner-only). confirmed/cancelled — терминальные.
const NEXT_STATUS: Record<string, { status: string; label: string }> = {
  draft:       { status: 'in_registry', label: 'В реестр' },
  in_registry: { status: 'sent',        label: 'Отправить' },
  sent:        { status: 'confirmed',   label: 'Подтвердить' },
}
const CANCELLABLE = ['draft', 'in_registry', 'sent']

const busyId = ref<number | null>(null)
const notice = ref('')

function errText(e: any, fallback: string) {
  return e?.data?.statusMessage || e?.statusMessage || e?.data?.message || fallback
}

async function setStatus(id: number, status: string) {
  if (busyId.value) return
  busyId.value = id
  notice.value = ''
  try {
    await useApi()(`/payouts/${id}/status`, { method: 'POST', body: { status } })
    await refresh()
  } catch (e: any) {
    notice.value = errText(e, 'Не удалось изменить статус выплаты')
  } finally {
    busyId.value = null
  }
}

// --- Создание выплаты (модалка, owner-only) ---
const showCreate = ref(false)
const creating = ref(false)
const formError = ref('')
const form = reactive({ period: '', amount: '', method: '' })

function openCreate() {
  form.period = ''
  form.amount = ''
  form.method = ''
  formError.value = ''
  showCreate.value = true
}

async function submitCreate() {
  formError.value = ''
  const period = form.period.trim()
  if (!period) { formError.value = 'Укажите период (например, 2026-07)'; return }
  const body: Record<string, any> = { period }
  if (form.amount !== '' && Number.isFinite(Number(form.amount))) body.amount = Number(form.amount)
  if (form.method) body.method = form.method
  creating.value = true
  try {
    await useApi()('/payouts', { method: 'POST', body })
    showCreate.value = false
    await refresh()
  } catch (e: any) {
    formError.value = errText(e, 'Не удалось создать выплату')
  } finally {
    creating.value = false
  }
}
</script>
<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">Выплаты</h1>
        <div class="page-sub">Реестр выплат и их статусы</div>
      </div>
      <div class="top-spacer"></div>
      <button v-if="isOwner && !noAccess" class="btn btn-primary" @click="openCreate">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
        Создать выплату
      </button>
    </div>

    <div v-if="noAccess" class="card">
      <div class="empty">Нет доступа к финансам</div>
    </div>

    <template v-else>
      <div v-if="notice" class="note note-err">{{ notice }}</div>

      <div class="card">
        <table>
          <thead>
            <tr>
              <th>Период</th>
              <th class="right">Сумма</th>
              <th>Метод</th>
              <th>Статус</th>
              <th>Дата</th>
              <th>Документ</th>
              <th v-if="isOwner">Действия</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in data?.items" :key="p.id" @click="navigateTo(`/payouts/${p.id}`)">
              <td class="t-strong">{{ p.period }}</td>
              <td class="right num t-strong">{{ money(p.amount) }}</td>
              <td>{{ p.method || '—' }}</td>
              <td><span class="badge" :class="payoutBadge(p.status).cls">{{ payoutBadge(p.status).label }}</span></td>
              <td class="t-muted">{{ fmtDate(p.date) }}</td>
              <td class="t-muted">{{ p.doc || '—' }}</td>
              <td v-if="isOwner" @click.stop>
                <div class="row-actions">
                  <button
                    v-if="NEXT_STATUS[p.status]"
                    class="btn btn-ghost btn-sm"
                    :disabled="busyId === p.id"
                    @click.stop="setStatus(p.id, NEXT_STATUS[p.status].status)">
                    {{ NEXT_STATUS[p.status].label }}
                  </button>
                  <button
                    v-if="CANCELLABLE.includes(p.status)"
                    class="btn btn-ghost btn-sm btn-danger"
                    :disabled="busyId === p.id"
                    @click.stop="setStatus(p.id, 'cancelled')">
                    Отменить
                  </button>
                  <span v-if="!NEXT_STATUS[p.status] && !CANCELLABLE.includes(p.status)" class="t-muted">—</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="data?.items && !data.items.length" class="empty">Выплат пока нет</div>
      </div>

      <div class="legend" style="margin-top:12px">
        Статусы:
        <span v-for="(v, k) in PAYOUT_STATUS" :key="k" class="badge" :class="v.cls">{{ v.label }}</span>
      </div>
    </template>

    <!-- Создание выплаты (owner) -->
    <div v-if="showCreate" class="overlay" @click.self="showCreate = false">
      <div class="modal modal-narrow">
        <div class="modal-h">
          <h3>Создать выплату</h3>
          <div class="top-spacer"></div>
          <button class="x" @click="showCreate = false">✕</button>
        </div>
        <div class="modal-b">
          <div class="field">
            <label>Период</label>
            <input class="input" v-model="form.period" placeholder="2026-07" @keyup.enter="submitCreate" />
          </div>
          <div class="field">
            <label>Сумма, ₽ <span class="t-muted">(необязательно)</span></label>
            <input class="input" type="number" min="0" v-model="form.amount" placeholder="напр. 50000" @keyup.enter="submitCreate" />
          </div>
          <div class="field">
            <label>Метод <span class="t-muted">(необязательно)</span></label>
            <select class="select select-block" v-model="form.method">
              <option value="">— не указан —</option>
              <option value="Банковский перевод">Банковский перевод</option>
              <option value="Карта">Карта</option>
              <option value="Наличные">Наличные</option>
            </select>
          </div>
          <div v-if="formError" class="note note-err">{{ formError }}</div>
          <div class="modal-actions">
            <button class="btn btn-ghost" @click="showCreate = false">Отмена</button>
            <button class="btn btn-primary" :disabled="creating" @click="submitCreate">{{ creating ? 'Создание…' : 'Создать' }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.row-actions{display:flex;gap:6px;flex-wrap:wrap}
.btn-sm{padding:5px 10px;font-size:12.5px;border-radius:8px}
.btn-danger{color:var(--red);border-color:#f3caca}
.btn-danger:hover{background:var(--red-soft)}
.note-err{background:var(--red-soft);border-color:#f3caca;color:#b91c1c;margin-bottom:12px}
.modal-narrow{width:460px}
.select-block{width:100%}
.modal-actions{margin-top:16px;display:flex;gap:8px;justify-content:flex-end}
</style>
