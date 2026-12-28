import type { Remotion } from "../remotion.types"
import type { LandingVideos } from "../../../src/modules/_core/types/landing-videos"
import { I18N } from "../../../src/integrations/use-intl/i18n.constants"
import { LANDING_VIDEOS } from "../../../src/modules/_core/constants/landing-videos"

import type { ComponentType } from "react"

import { Composition } from "remotion"

import { AppTour } from "./app-tour"
import { CostCurve } from "./cost-curve"
import { CourseTour } from "./course-tour"
import { CoverageRun } from "./coverage-run"
import { LocaleFormat } from "./locale-format"
import { MergeGate } from "./merge-gate"
import { PageDesigner } from "./page-designer"
import { RecordAudit } from "./record-audit"
import { ScaffoldCli } from "./scaffold-cli"
import { BAND_DURATION, FPS, SURFACE_DURATION, TERMINAL_DURATION, TOUR_DURATION, WIDE_DURATION } from "../timing"

interface LandingVideo {
  readonly component: ComponentType<Remotion["videoProps"]>
  readonly durationInFrames: number
  readonly height: number
  readonly width: number
}

const VIDEOS = {
  "app-tour": { component: AppTour, durationInFrames: TOUR_DURATION, ...LANDING_VIDEOS.SIZES["app-tour"] },
  "cost-curve": { component: CostCurve, durationInFrames: BAND_DURATION, ...LANDING_VIDEOS.SIZES["cost-curve"] },
  "merge-gate": { component: MergeGate, durationInFrames: BAND_DURATION, ...LANDING_VIDEOS.SIZES["merge-gate"] },
  "locale-format": { component: LocaleFormat, durationInFrames: BAND_DURATION, ...LANDING_VIDEOS.SIZES["locale-format"] },
  "scaffold-cli": { component: ScaffoldCli, durationInFrames: BAND_DURATION, ...LANDING_VIDEOS.SIZES["scaffold-cli"] },
  "page-designer": { component: PageDesigner, durationInFrames: SURFACE_DURATION, ...LANDING_VIDEOS.SIZES["page-designer"] },
  "record-audit": { component: RecordAudit, durationInFrames: BAND_DURATION, ...LANDING_VIDEOS.SIZES["record-audit"] },
  "coverage-run": { component: CoverageRun, durationInFrames: TERMINAL_DURATION, ...LANDING_VIDEOS.SIZES["coverage-run"] },
  "course-tour": { component: CourseTour, durationInFrames: WIDE_DURATION, ...LANDING_VIDEOS.SIZES["course-tour"] },
} satisfies Record<LandingVideos["id"], LandingVideo>

const UNRENDERED: Remotion["videoProps"] = {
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
