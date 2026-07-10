import type { SnapshotMeta } from '~/server/utils/store'

// Russian plural picker: (n, «минуту», «минуты», «минут»).
function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

// Human relative time in Russian, or «ещё не синхронизировано» when never synced.
export function relTime(iso?: string | null): string {
  if (!iso) return 'ещё не синхронизировано'
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return 'ещё не синхронизировано'
  const sec = Math.round((Date.now() - t) / 1000)
  if (sec < 45) return 'только что'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min} ${plural(min, 'минуту', 'минуты', 'минут')} назад`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr} ${plural(hr, 'час', 'часа', 'часов')} назад`
  const day = Math.round(hr / 24)
  return `${day} ${plural(day, 'день', 'дня', 'дней')} назад`
}

type SyncStatus = { type: 'ok' | 'error'; text: string } | null

// Shared sync state for the cabinet shell. Backed by `useState` so the header,
// wherever it re-renders, reads a single source of truth for the last snapshot.
export function useSync() {
  const meta = useState<SnapshotMeta | null>('sync:meta', () => null)
  const syncing = useState<boolean>('sync:syncing', () => false)
  const status = useState<SyncStatus>('sync:status', () => null)

  // Pull last-sync metadata. Silent on failure — the indicator just falls back
  // to «ещё не синхронизировано».
  async function refresh() {
    try {
      meta.value = await useApi()<SnapshotMeta | null>('/sync-status')
    } catch {
      // ignore
    }
  }

  // Trigger a full portal sync. Surfaces success/error inline; a 503 (portal
  // unreachable) is mapped to the user-facing «Портал недоступен…» message. On
  // failure we still re-read meta, which runSync stamps with ok:false.
  async function run() {
    if (syncing.value) return
    syncing.value = true
    status.value = null
    try {
      meta.value = await useApi()<SnapshotMeta>('/sync', { method: 'POST' })
      status.value = { type: 'ok', text: 'Снимок обновлён' }
      // Подтянуть данные текущего экрана (клиенты/сделки/дашборд/выплаты) без ручной перезагрузки.
      await refreshNuxtData()
    } catch (err: any) {
      const text = err?.statusCode === 503
        ? 'Портал недоступен, снимок не обновлён'
        : (err?.data?.statusMessage || err?.statusMessage || 'Не удалось синхронизировать')
      status.value = { type: 'error', text }
      await refresh()
    } finally {
      syncing.value = false
    }
  }

  const lastSyncLabel = computed(() => relTime(meta.value?.syncedAt))

  return { meta, syncing, status, lastSyncLabel, refresh, run }
}
