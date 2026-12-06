import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

const BAND = { height: 440, width: 1200 } as const
const SURFACE = { height: 1000, width: 1600 } as const
const TERMINAL = { height: 520, width: 1200 } as const
const WIDE = { height: 900, width: 1600 } as const

export const LANDING_VIDEO_SIZES = {
  "app-tour": SURFACE,
  "cost-curve": BAND,
  "course-tour": WIDE,
  "coverage-run": TERMINAL,
  "locale-format": BAND,
  "merge-gate": BAND,
  "page-designer": SURFACE,
  "record-audit": BAND,
  "scaffold-cli": BAND,
} as const

export type LandingVideoId = keyof typeof LANDING_VIDEO_SIZES

export const LANDING_LOOP_VISIBLE_PERCENT = 10

const POSTER_WIDTH = { BAND: 600, LARGE: 1280, PANEL: 800, SMALL: 640 } as const

export const LANDING_VIDEO_POSTER_WIDTHS = {
  "app-tour": [POSTER_WIDTH.SMALL, POSTER_WIDTH.PANEL, POSTER_WIDTH.LARGE],
  "cost-curve": [POSTER_WIDTH.BAND],
  "course-tour": [POSTER_WIDTH.PANEL],
  "coverage-run": [POSTER_WIDTH.BAND],
  "locale-format": [POSTER_WIDTH.BAND],
  "merge-gate": [POSTER_WIDTH.BAND],
  "page-designer": [POSTER_WIDTH.PANEL],
  "record-audit": [POSTER_WIDTH.BAND],
  "scaffold-cli": [POSTER_WIDTH.BAND],
} as const satisfies Record<LandingVideoId, readonly number[]>

export const LANDING_VIDEO_DIRECTORY = "src/presentation/assets/motion"

export const LANDING_TOUR_COURSE = "code-walkthrough"

interface LandingVideoMessages {
  readonly [key: string]: LandingVideoMessages | string
}

export interface LandingVideoCourse {
  readonly chapters: readonly {
    readonly lessons: readonly { readonly access: string; readonly title: string }[]
    readonly title: string
  }[]
  readonly kind: string
  readonly summary: string
  readonly title: string
}

export interface LandingVideoValues {
  readonly authCost: string
  readonly ciWorkflowPath: string
  readonly coverageCommand: string
  readonly coverageSummaryPath: string
  readonly coverageThreshold: number
  readonly languages: number
  readonly offerTier: string
}

export interface LandingVideoProps {
  readonly course: LandingVideoCourse
  readonly locale: SupportedLocale
  readonly messages: LandingVideoMessages
  readonly values: LandingVideoValues
}
