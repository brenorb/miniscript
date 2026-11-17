// Generated-input check of the deterministic policy path.
// Usage: npx tsx .claude/skills/verify-policy-timelocks/check-timelocks.ts [CASES] [SEED]
import { deterministicPolicyRepair } from '../../../src/lib/deterministicPolicyRepair'
import { relativeTimelockProblem, summarizeExpression } from '../../../src/lib/miniscriptTooling'

const cases = Number(process.argv[2] ?? 400)
let seed = Number(process.argv[3] ?? 1)
const rand = () => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed / 2 ** 31 }
const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)]
const failures: string[] = []
const fail = (rule: string, detail: string) => { if (failures.length < 10) failures.push(`${rule}: ${detail}`) }

// BIP68 as consensus reads it, written independently of the code under test.
const bip68 = (n: number) => ({ fits: n >= 1 && (n & ~0x40ffff) === 0 && (n & 0xffff) > 0 })

// TimelockMatchesConsensus: the tooling flags exactly the older() values that
// BIP68 would not read as written.
for (const n of [1, 6, 144, 12960, 65535, 65536, 72000, 131071, 4194304, 4194305, 4259839, 4259840, 2 ** 31 - 1]) {
  const flagged = relativeTimelockProblem(`older(${n})`) !== null
  if (flagged === bip68(n).fits) fail('TimelockMatchesConsensus', `older(${n}) flagged=${flagged}`)
}

const templates = [
  (d: string) => `A 2FA wallet: user and service sign together, after ${d} the user alone is enough`,
  (d: string) => `HTLC between buyer and seller with the decryption key, refund to buyer after ${d}`,
  (d: string) => `2 of 3 multisig, and after ${d} any 2 out of 3 can spend`,
  (d: string) => `Vault with all 3 keys, after ${d}`,
]
const durations = () => pick([`${1 + Math.floor(rand() * 900)} days`, `${1 + Math.floor(rand() * 20000)} hours`, `${1 + Math.floor(rand() * 90000)} blocks`])

for (let i = 0; i < cases; i += 1) {
  const prompt = pick(templates)(durations())
  const policy = deterministicPolicyRepair(prompt, '')
  if (!policy) continue
  // RepairKeepsTheDelay: a deterministic repair never contains a timelock
  // consensus would read differently.
  for (const match of policy.matchAll(/older\((\d+)\)/g)) {
    if (!bip68(Number(match[1])).fits) fail('RepairKeepsTheDelay', `${prompt} -> ${policy}`)
  }
  // RepairCompiles: what the repair returns is accepted by the workbench.
  const summary = await summarizeExpression(policy, 'p2wsh')
  if (!summary.valid) fail('RepairCompiles', `${policy}: ${summary.error}`)
}

console.log(`checked ${cases} generated requests, seed ${process.argv[3] ?? 1}`)
if (failures.length) { console.log(failures.join('\n')); process.exit(1) }
console.log('all timelock rules hold')
