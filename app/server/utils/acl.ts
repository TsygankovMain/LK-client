import type { Role } from './store'

// Re-export the single source-of-truth Role from the store so endpoints can
// import it from here without reaching into the store type module.
export type { Role }

/**
 * Finance visibility gate. Access is AGENCY-LEVEL: every agency role (owner,
 * agent, viewer) sees monetary fields; only `client` is restricted. Kept robust
 * against a future `client_*` variant. Consumed by the read endpoints when
 * projecting rows. (Per-role granularity is deferred to production.)
 */
export function canSeeFinance(role: Role): boolean {
  return role !== 'client' && !String(role).startsWith('client')
}
