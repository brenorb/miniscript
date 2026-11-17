---
name: verify-policy-timelocks
description: Check that the miniscript workbench never presents a relative timelock that consensus would enforce differently, whether a user typed it or the deterministic repair wrote it. Use when changing relativeTimelockProblem or summarizeExpression in src/lib/miniscriptTooling.ts, or extractDurationBlocks and deterministicPolicyRepair in src/lib/deterministicPolicyRepair.ts.
---

# Verify policy timelocks

**Properties**, checked on the real code:

- `TimelockMatchesConsensus`: `relativeTimelockProblem` flags exactly the `older(n)` values BIP68 does not read as written. Consensus keeps only the low 16 bits, in blocks or, with bit 22, in 512-second units.
- `RepairKeepsTheDelay`: `deterministicPolicyRepair` never returns an `older()` that consensus would read differently.
- `RepairCompiles`: every deterministic repair passes `summarizeExpression`.

**Harm if broken.** A user asks for a 500-day recovery delay and gets a wallet the backup key can spend after about 45 days.

## Run

```sh
npx tsx .claude/skills/verify-policy-timelocks/check-timelocks.ts 400 1
npx vitest run src/lib/timelockRules.test.ts
```

The script's arguments are the number of generated requests and the seed; it prints `all timelock rules hold`. The requests are 2FA, HTLC, threshold and vault templates with delays up to 900 days, 20,000 hours or 90,000 blocks.

## Able to fail

Disable the `durationBlocks > MAX_RELATIVE_BLOCKS` guard in `deterministicPolicyRepair`. The script then reports `RepairKeepsTheDelay` and `RepairCompiles`. Before commit a49d6b0, `summarizeExpression` accepted `older(72000)` as valid and sane.

## Coverage

Synced with the code at commit `cb94faa`. Covered: `relativeTimelockProblem`, `summarizeExpression` for P2WSH, and `deterministicPolicyRepair` for the templated requests. Not covered: `after()` absolute timelocks, the LLM design and repair programs, and Taproot compilation.
