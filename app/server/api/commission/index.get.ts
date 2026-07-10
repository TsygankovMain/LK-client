import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

// Вознаграждение — финансовый блок (ft-05, П1): viewer не имеет доступа вовсе.
//
// TODO Ф3: вознаграждение считаем из СПА «Выплаты» — в v2 локальной таблицы
// начислений нет. Пока раздел отдаёт пустой реестр с нулевой сводкой, сохраняя
// форму ответа для страницы (items + kpis).
export default defineEventHandler((event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  // Параметры status/period принимаем для совместимости с UI, но фильтровать нечего.
  getQuery(event)

  const items: [] = []
  const kpis = { expected: 0, accruedConfirmed: 0, paid: 0 }
  return { items, kpis }
})
