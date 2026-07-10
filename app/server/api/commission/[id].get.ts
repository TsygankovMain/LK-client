import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

// Карточка начисления — финансовый блок (ft-05, П1): viewer не имеет доступа.
//
// TODO Ф3: вознаграждение считаем из СПА «Выплаты» — в v2 локальной таблицы
// начислений нет, поэтому любое начисление считается ненайденным (404). Форма
// ответа страницы не ломается: она показывает заглушку, а не рендерит null.
export default defineEventHandler((event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  getRouterParam(event, 'id')
  throw createError({ statusCode: 404, statusMessage: 'Начисление не найдено' })
})
