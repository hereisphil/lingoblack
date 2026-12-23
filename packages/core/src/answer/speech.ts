import type { Evaluation } from "./evaluate"
import { evaluateDictation, type DictationOptions } from "./listening"

/** One guess from a speech recognizer, as the Web Speech API's alternatives give it. */
export type SpeechAlternative = {
  readonly transcript: string
  /** 0 to 1. Missing or 0 means the recognizer didn't say, as Safari does. */
  readonly confidence?: number
}

/** Below this, a recognizer's guess says more about the microphone than the learner. */
export const MIN_SPEECH_CONFIDENCE = 0.4

export type SpeechOptions = DictationOptions & {
  /** Overrides `MIN_SPEECH_CONFIDENCE`. */
  readonly minConfidence?: number
}

/**
 * A hook for speech scoring later (#137): no speech is recognized here. Each guess the recognizer
 * kept is checked as dictation, and the best one wins, so a word it half heard still counts.
 */
export function evaluateSpeech(
  term: string,
  alternatives: readonly SpeechAlternative[],
  { minConfidence = MIN_SPEECH_CONFIDENCE, ...dictation }: SpeechOptions = {}
): Evaluation {
  let best: Evaluation = { verdict: "wrong" }
  for (const { transcript, confidence } of alternatives) {
    if (
      confidence !== undefined &&
      confidence > 0 &&
      confidence < minConfidence
    ) {
      continue
    }
    const evaluation = evaluateDictation(term, transcript, dictation)
    if (rank(evaluation) < rank(best)) best = evaluation
  }
  return best
}

/** Lower is better: exact, then near by fewest typos. Ties keep the recognizer's order. */
function rank(evaluation: Evaluation): number {
  if (evaluation.verdict === "exact") return 0
  if (evaluation.verdict === "near") return 1 + evaluation.typos
  return Number.POSITIVE_INFINITY
}
