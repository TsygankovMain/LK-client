import type { Role } from './store'

// Re-export the single source-of-truth Role from the store so endpoints can
// import it from here without reaching into the store type module.
export type { Role }

/**
 * Finance visibility gate. Owners and agents see monetary fields; viewers and
 * clients do not. Consumed by the read endpoints when projecting rows.
 */
export function canSeeFinance(role: Role): boolean {
  return role === 'owner' || role === 'agent'
}
