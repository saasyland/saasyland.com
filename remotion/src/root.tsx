import { LANDING_VIDEO_SIZES, type LandingVideoId } from "../../src/data/landing-videos"
import { I18N } from "../../src/integrations/use-intl/i18n.config"

import type { ComponentType } from "react"

import { Composition } from "remotion"

import { AppTour } from "./compositions/app-tour"
import { CostCurve } from "./compositions/cost-curve"
import { CourseTour } from "./compositions/course-tour"
import { CoverageRun } from "./compositions/coverage-run"
import { LocaleFormat } from "./compositions/locale-format"
import { MergeGate } from "./compositions/merge-gate"
import { PageDesigner } from "./compositions/page-designer"
import { RecordAudit } from "./compositions/record-audit"
import { ScaffoldCli } from "./compositions/scaffold-cli"
import type { VideoProps } from "./props"
import { BAND_DURATION, FPS, SURFACE_DURATION, TERMINAL_DURATION, TOUR_DURATION, WIDE_DURATION } from "./timing"

interface Video {
  readonly component: ComponentType<VideoProps>
  readonly durationInFrames: number
  readonly height: number
  readonly width: number
}

const VIDEOS = {
  "app-tour": { component: AppTour, durationInFrames: TOUR_DURATION, ...LANDING_VIDEO_SIZES["app-tour"] },
  "cost-curve": { component: CostCurve, durationInFrames: BAND_DURATION, ...LANDING_VIDEO_SIZES["cost-curve"] },
  "merge-gate": { component: MergeGate, durationInFrames: BAND_DURATION, ...LANDING_VIDEO_SIZES["merge-gate"] },
  "locale-format": { component: LocaleFormat, durationInFrames: BAND_DURATION, ...LANDING_VIDEO_SIZES["locale-format"] },
  "scaffold-cli": { component: ScaffoldCli, durationInFrames: BAND_DURATION, ...LANDING_VIDEO_SIZES["scaffold-cli"] },
  "page-designer": { component: PageDesigner, durationInFrames: SURFACE_DURATION, ...LANDING_VIDEO_SIZES["page-designer"] },
  "record-audit": { component: RecordAudit, durationInFrames: BAND_DURATION, ...LANDING_VIDEO_SIZES["record-audit"] },
  "coverage-run": { component: CoverageRun, durationInFrames: TERMINAL_DURATION, ...LANDING_VIDEO_SIZES["coverage-run"] },
  "course-tour": { component: CourseTour, durationInFrames: WIDE_DURATION, ...LANDING_VIDEO_SIZES["course-tour"] },
} satisfies Record<LandingVideoId, Video>

const UNRENDERED: VideoProps = {
  course: { chapters: [], kind: "", summary: "", title: "" },
  locale: I18N.DEFAULT_LOCALE,
  messages: {},
  values: {
    authCost: "",
    ciWorkflowPath: "",
    coverageCommand: "",
    coverageSummaryPath: "",
    coverageThreshold: 0,
    languages: 0,
    offerTier: "",
  },
}

export function RemotionRoot() {
  return Object.entries(VIDEOS).map(([id, video]) => <Composition {...video} defaultProps={UNRENDERED} fps={FPS} id={id} key={id} />)
}
