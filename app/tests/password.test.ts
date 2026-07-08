import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '../server/utils/password'

describe('password', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('S3cret!')
    expect(hash).not.toContain('S3cret!')
    expect(await verifyPassword('S3cret!', hash)).toBe(true)
    expect(await verifyPassword('nope', hash)).toBe(false)
  })
})
