// Ported from demo/index.html's BADGE map — status/stage/pay keys -> [cssClass, label].
type BadgeEntry = [string, string]

const BADGE: Record<string, BadgeEntry> = {
  // client status
  active: ['b-green', 'Активен'], on_hold: ['b-amber', 'На паузе'], archive: ['b-gray', 'Архив'],
  // deal stage
  won: ['b-green', 'Выиграна'], progress: ['b-blue', 'В работе'], lost: ['b-red', 'Проиграна'],
  // payment
  paid: ['b-green', 'Оплачена'], partial: ['b-amber', 'Частично'], unpaid: ['b-gray', 'Не оплачена'],
  // accrual
  expected: ['b-amber', 'Ожидается'], accrued: ['b-blue', 'Начислено'], confirmed: ['b-violet', 'Подтверждено'],
  rejected: ['b-red', 'Отклонено'], adjusted: ['b-gray', 'Скорректировано'],
  // payout
  draft: ['b-gray', 'Черновик'], in_registry: ['b-blue', 'В реестре'], sent: ['b-amber', 'Отправлена'],
  cancelled: ['b-red', 'Отменена'],
  // support (cabinet)
  new: ['b-blue', 'Новое'], in_progress: ['b-amber', 'В работе'], waiting: ['b-violet', 'Ожидает ответа'],
  resolved: ['b-green', 'Решено'], closed: ['b-gray', 'Закрыто'],
  // priority
  high: ['b-red', 'Высокий'], normal: ['b-gray', 'Обычный'],
  // сопровождение (client cabinet support plan)
  paused: ['b-amber', 'Приостановлено'], finished: ['b-gray', 'Завершено'],
}

export function useBadges() {
  function badge(key?: string | null): { cls: string; label: string } {
    if (!key) return { cls: 'b-gray', label: '—' }
    const entry = BADGE[key]
    return entry ? { cls: entry[0], label: entry[1] } : { cls: 'b-gray', label: key }
  }
  return { badge }
}
