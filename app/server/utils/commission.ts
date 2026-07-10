// Agent commission (вознаграждение) engine — a PURE function, no I/O.
//
// Given the raw snapshot arrays (deals + payouts), one agent company id, and that
// agent's reward rate in percent, it derives the per-deal commission line items and
// the three headline KPIs the cabinet shows (expected / accrued / paid).
//
// Model (v2, no local accruals table):
//   • Every non-lost deal of THIS agent yields a commission line: amount = round(sum * rate%).
//   • A WON deal is 'accrued' (the reward is earned); any other non-lost stage is
//     'expected' (in the pipeline, not yet earned).
//   • 'paid' is money actually confirmed via the payouts SPA (status 'confirmed').
import type { Deal, Payout } from './store'

export type CommissionStatus = 'expected' | 'accrued'

export interface CommissionItem {
  dealId: number
  title: string
  base: number // deal sum the reward is computed from
  ratePct: number // reward rate in percent
  amount: number // round(base * ratePct / 100)
  status: CommissionStatus
}

export interface CommissionKpis {
  expected: number // Σ amount of 'expected' items
  accrued: number // Σ amount of 'accrued' items
  paid: number // Σ amount of this agent's 'confirmed' payouts
}

export interface CommissionResult {
  items: CommissionItem[]
  kpis: CommissionKpis
}

/**
 * Compute one agent's commission register + KPIs.
 *
 * @param deals   any deal array (filtered internally to this agent, non-lost)
 * @param agentCompanyId  the agent company whose commission is being computed
 * @param ratePct reward rate in PERCENT (e.g. 10 → 10%)
 * @param payouts any payout array (only this agent's 'confirmed' rows count toward `paid`)
 */
export function computeCommission(
  deals: Deal[],
  agentCompanyId: number,
  ratePct: number,
  payouts: Payout[],
): CommissionResult {
  const items: CommissionItem[] = []
  for (const d of deals) {
    if (d.agentCompanyId !== agentCompanyId) continue
    if (d.stage === 'lost') continue
    const base = d.sum
    items.push({
      dealId: d.id,
      title: d.title,
      base,
      ratePct,
      amount: Math.round((base * ratePct) / 100),
      status: d.stage === 'won' ? 'accrued' : 'expected',
    })
  }

  let expected = 0
  let accrued = 0
  for (const it of items) {
    if (it.status === 'expected') expected += it.amount
    else accrued += it.amount
  }

  let paid = 0
  for (const p of payouts) {
    if (p.agentCompanyId === agentCompanyId && p.status === 'confirmed') paid += p.amount
  }

  return { items, kpis: { expected, accrued, paid } }
}
