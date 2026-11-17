import { describe, expect, it } from 'vitest'

import { deterministicPolicyRepair } from './deterministicPolicyRepair'
import { summarizeExpression } from './miniscriptTooling'

// TimelockRules: a relative timelock must mean what it says under BIP68,
// where only the low 16 bits count and bit 22 switches to 512-second units.
describe('relative timelocks', () => {
  it('flags older() values that BIP68 would read as a shorter lock', async () => {
    const summary = await summarizeExpression('and(pk(user),or(99@pk(service),older(72000)))', 'p2wsh')
    expect(summary.valid).toBe(false)
    expect(summary.error).toMatch(/6464/)
  })

  it('accepts block and 512-second relative timelocks that fit', async () => {
    expect((await summarizeExpression('and(pk(a),older(65535))', 'p2wsh')).valid).toBe(true)
    expect((await summarizeExpression('and(pk(a),older(4194314))', 'p2wsh')).valid).toBe(true)
  })

  it('does not repair a request whose delay no relative timelock can hold', () => {
    const prompt = 'A 2FA wallet: user and service sign together, after 500 days the user alone is enough'
    expect(deterministicPolicyRepair(prompt, '')).toBeNull()
  })

  it('still repairs the same request with a delay that fits', () => {
    const prompt = 'A 2FA wallet: user and service sign together, after 90 days the user alone is enough'
    expect(deterministicPolicyRepair(prompt, '')).toBe('and(pk(user),or(99@pk(service),older(12960)))')
  })
})
