import {
  analyzeMiniscript,
  compileMiniscript,
  satisfier,
} from '@bitcoinerlab/miniscript'
import {
  compilePolicy,
  compilePolicyTaproot,
  ready,
} from '@bitcoinerlab/miniscript-policies'

import { formatUnknownError } from './formatUnknownError'
import { policyToMermaid, sanitizePolicyInput } from './policyFlowchart'

export type CompileContext = 'p2wsh' | 'taproot'
export type ExpressionKind = 'policy' | 'miniscript'

export type ScriptSummary = {
  kind: ExpressionKind
  input: string
  normalizedInput: string
  context: CompileContext
  miniscript: string
  asm: string
  policyCompilerSane?: boolean
  policyCompilerSublevel?: boolean
  valid: boolean
  sane: boolean
  saneSublevel: boolean
  nonMalleable: boolean
  needsSignature: boolean
  timelockMix: boolean
  hasDuplicateKeys: boolean
  error: string | null
  satisfactions: {
    nonMalleable: string[]
    malleable: string[]
  }
  mermaid?: string
}

function looksLikePolicy(source: string): boolean {
  return /^(pk|after|older|sha256|hash256|ripemd160|hash160|and|or|thresh)\(/i.test(
    source.trim(),
  )
}

function extractSatisfactions(
  miniscript: string,
  context: CompileContext,
): ScriptSummary['satisfactions'] {
  try {
    const result = satisfier(miniscript, {
      tapscript: context === 'taproot',
      maxSolutions: 24,
    })
    return {
      nonMalleable: result.nonMalleableSats.map(({ asm }) => asm),
      malleable: result.malleableSats.map(({ asm }) => asm),
    }
  } catch {
    return { nonMalleable: [], malleable: [] }
  }
}

function buildFailureSummary(
  rawInput: string,
  normalizedInput: string,
  context: CompileContext,
  kind: ExpressionKind,
  miniscript: string,
  error: string,
  policyCompilerSane?: boolean,
  policyCompilerSublevel?: boolean,
): ScriptSummary {
  return {
    kind,
    input: rawInput,
    normalizedInput,
    context,
    miniscript,
    asm: '',
    policyCompilerSane,
    policyCompilerSublevel,
    valid: false,
    sane: false,
    saneSublevel: false,
    nonMalleable: false,
    needsSignature: false,
    timelockMix: false,
    hasDuplicateKeys: false,
    error,
    satisfactions: { nonMalleable: [], malleable: [] },
    mermaid:
      kind === 'policy'
        ? (() => {
            try {
              return policyToMermaid(normalizedInput)
            } catch {
              return undefined
            }
          })()
        : undefined,
  }
}

const BIP68_TYPE_FLAG = 1 << 22
const BIP68_VALUE_MASK = 0xffff

/**
 * Describe the first older(n) whose BIP68 meaning differs from its number.
 *
 * Consensus keeps only the low 16 bits of a relative timelock, in blocks, or
 * in 512-second units when bit 22 is set. older(72000) therefore locks for
 * 6464 blocks, about 45 days, not 72000 blocks. The policy compiler accepts
 * such values, so the workbench checks them itself.
 */
export function relativeTimelockProblem(expression: string): string | null {
  for (const match of expression.matchAll(/older\((\d+)\)/g)) {
    const value = Number(match[1])
    const effective = value & BIP68_VALUE_MASK
    const extraBits = value & ~(BIP68_TYPE_FLAG | BIP68_VALUE_MASK)
    if (!Number.isSafeInteger(value) || extraBits !== 0 || effective === 0) {
      const unit = value & BIP68_TYPE_FLAG ? '512-second intervals' : 'blocks'
      return (
        `older(${match[1]}) is not a relative timelock as written: BIP68 reads ` +
        `only its low 16 bits, so it would lock for ${effective} ${unit}. ` +
        'Relative locks hold at most 65535 blocks; use after() for longer delays.'
      )
    }
  }
  return null
}

export async function summarizeExpression(
  rawInput: string,
  context: CompileContext,
): Promise<ScriptSummary> {
  await ready
  const normalizedInput = rawInput.trim()
  const policyLike = looksLikePolicy(normalizedInput)
  const sanitizedInput = policyLike
    ? sanitizePolicyInput(normalizedInput)
    : normalizedInput

  let miniscript: string
  let asm = ''
  let policyCompilerSane: boolean | undefined
  let policyCompilerSublevel: boolean | undefined
  let policyError: string | null = null

  try {
    if (policyLike) {
      if (context === 'taproot') {
        const compiled = compilePolicyTaproot(sanitizedInput)
        miniscript = compiled.miniscript
        policyCompilerSane = compiled.issane
        if (!compiled.issane) {
          policyError = compiled.miniscript
        }
      } else {
        const compiled = compilePolicy(sanitizedInput)
        miniscript = compiled.miniscript
        policyCompilerSane = compiled.issane
        policyCompilerSublevel = compiled.issanesublevel
        asm = compiled.asm
        if (!compiled.issane) {
          policyError = compiled.miniscript
        }
      }
    } else {
      miniscript = sanitizedInput
    }
  } catch (error) {
    return buildFailureSummary(
      rawInput,
      sanitizedInput,
      context,
      policyLike ? 'policy' : 'miniscript',
      sanitizedInput,
      formatUnknownError(error),
    )
  }

  let compileResult
  let analysis
  try {
    compileResult = compileMiniscript(miniscript, {
      tapscript: context === 'taproot',
    })
    analysis = analyzeMiniscript(miniscript, {
      tapscript: context === 'taproot',
    })
  } catch (error) {
    return buildFailureSummary(
      rawInput,
      sanitizedInput,
      context,
      policyLike ? 'policy' : 'miniscript',
      miniscript,
      policyError ??
        formatUnknownError(error),
      policyCompilerSane,
      policyCompilerSublevel,
    )
  }

  const effectiveAsm = asm || compileResult.asm
  const timelockError = relativeTimelockProblem(miniscript)
  const error = policyError ?? timelockError ?? compileResult.error ?? analysis.error

  return {
    kind: policyLike ? 'policy' : 'miniscript',
    input: rawInput,
    normalizedInput: sanitizedInput,
    context,
    miniscript,
    asm: effectiveAsm,
    policyCompilerSane,
    policyCompilerSublevel,
    valid: analysis.valid && !timelockError,
    sane: analysis.issane && !timelockError,
    saneSublevel: analysis.issanesublevel,
    nonMalleable: analysis.nonMalleable,
    needsSignature: analysis.needsSignature,
    timelockMix: analysis.timelockMix,
    hasDuplicateKeys: analysis.hasDuplicateKeys,
    error,
    satisfactions: extractSatisfactions(miniscript, context),
    mermaid: policyLike ? policyToMermaid(sanitizedInput) : undefined,
  }
}
