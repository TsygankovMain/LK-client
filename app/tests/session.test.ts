import { describe, it, expect } from 'vitest'
import { newSessionToken, hashToken } from '../server/utils/session'

describe('session token', () => {
  it('generates a random token and a stable hash', () => {
    const a = newSessionToken()
    const b = newSessionToken()
    expect(a).toHaveLength(64)
    expect(a).not.toEqual(b)
    expect(hashToken(a)).toEqual(hashToken(a))
    expect(hashToken(a)).not.toEqual(a)
  })
})
