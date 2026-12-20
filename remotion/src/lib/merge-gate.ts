import { LANDING_VIDEO_SIZES } from "../../../src/data/landing-videos"

import { interpolate } from "remotion"

import { CLAMP, EASE, FPS } from "../timing"

const PADDING = 62

export const RAIL = { ENTRY_X: PADDING, EXIT_X: LANDING_VIDEO_SIZES["merge-gate"].width - PADDING, GATE_X: 690, Y: 258 } as const

export const COMMITS = [
  { enters: 0.35 * FPS, isPassing: true, sha: "4f1c9ab" },
  { enters: 1.5 * FPS, isPassing: true, sha: "b0e72d4" },
  { enters: 2.65 * FPS, isPassing: true, sha: "9ac31fe" },
  { enters: 3.8 * FPS, isPassing: false, sha: "1d84b60" },
  { enters: 5.3 * FPS, isPassing: true, sha: "77e0c52" },
] as const

type Commit = (typeof COMMITS)[number]

const ARRIVAL = 1.15 * FPS
const RELEASE = ARRIVAL + 0.75 * FPS
const EXIT = RELEASE + 1 * FPS
const REJECTION = 0.9 * FPS
const FADE = 6
const APPROACH = 4

const GLIDE = { easing: EASE.GLIDE, ...CLAMP }

interface CommitState {
  readonly className: string
  readonly opacity: number
  readonly x: number
}

interface GateState {
  readonly checked: number
  readonly isExamining: boolean
  readonly isRejecting: boolean
}

export const commitAt = ({ commit, frame }: Readonly<{ commit: Commit; frame: number }>): CommitState => {
  const elapsed = frame - commit.enters

  if (elapsed < RELEASE) {
    return {
      className: "fill-muted-foreground",
      opacity: elapsed < 0 ? 0 : 1,
      x: interpolate(elapsed, [0, ARRIVAL], [RAIL.ENTRY_X, RAIL.GATE_X], GLIDE),
    }
  }

  if (commit.isPassing) {
    return {
      className: "fill-ring",
      opacity: interpolate(elapsed, [EXIT - FADE, EXIT], [1, 0], CLAMP),
      x: interpolate(elapsed, [RELEASE, EXIT], [RAIL.GATE_X, RAIL.EXIT_X], GLIDE),
    }
  }

  return {
    className: "fill-destructive",
    opacity: interpolate(elapsed, [RELEASE, RELEASE + REJECTION], [1, 0], CLAMP),
    x: RAIL.GATE_X,
  }
}

export const gateAt = (frame: number): GateState => {
  const commit = COMMITS.find(({ enters, isPassing }) => {
    const elapsed = frame - enters

    return elapsed >= ARRIVAL - APPROACH && elapsed < RELEASE + (isPassing ? 0 : REJECTION)
  })

  if (!commit) {
    return { checked: 0, isExamining: false, isRejecting: false }
  }

  const elapsed = frame - commit.enters

  return {
    checked: interpolate(elapsed, [ARRIVAL, RELEASE], [0, 1], CLAMP),
    isExamining: true,
    isRejecting: !commit.isPassing && elapsed >= RELEASE,
  }
}
