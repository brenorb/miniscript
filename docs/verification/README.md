# Policy timelock verification

| Skill | What it checks | Tool |
| --- | --- | --- |
| [verify-policy-timelocks](../../.claude/skills/verify-policy-timelocks/SKILL.md) | No relative timelock is shown or generated that consensus would enforce differently | Generated requests against `deterministicPolicyRepair` and `summarizeExpression` |

The check found that `older(72000)`, which is 500 days of blocks, compiled as a valid, sane policy, although BIP68 enforces it as 6464 blocks, about 45 days. The workbench now rejects such values, and the deterministic repair refuses delays over 65,535 blocks.

## Design a wallet policy

Generated with pstack `/statechart` from [Design.tla](flows/design-a-wallet/Design.tla) ([TLC report](flows/design-a-wallet/report.md)).

```mermaid
---
title: "Design a wallet policy"
---
stateDiagram-v2
  s0: Describe the wallet
  s1: Drafting a policy
  s2: Asked to rephrase or simplify
  s3: Repairing against the compiler
  s4: Policy, script and analysis shown
  [*] --> s0
  s0 --> s1: you describe who can spend and when
  s0 --> s2: the request is not about a wallet
  s1 --> s3: the draft fails a check
  s1 --> s4: the draft compiles with consensus-safe timelocks
  s2 --> s0: you ask again
  s3 --> s2: no repair passes, for example a delay over 65535 blocks
  s3 --> s4: a repair compiles
  s4 --> s0: you ask again
```
