import type { AbstractIntlMessages } from "use-intl"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"

export interface LandingVideos {
  course: {
    readonly chapters: readonly {
      readonly lessons: readonly { readonly access: string; readonly title: string }[]
      readonly title: string
    }[]
    readonly kind: string
    readonly summary: string
    readonly title: string
  }
  id: keyof typeof LANDING_VIDEOS.SIZES
  messages: AbstractIntlMessages
  posterFormat: (typeof LANDING_VIDEOS.POSTER_FORMAT)[keyof typeof LANDING_VIDEOS.POSTER_FORMAT]
  props: {
    readonly course: LandingVideos["course"]
    readonly locale: I18n["locale"]
    readonly messages: LandingVideos["messages"]
    readonly values: LandingVideos["values"]
  }
  values: {
    readonly authCost: string
    readonly ciWorkflowPath: string
    readonly coverageCommand: string
    readonly coverageSummaryPath: string
    readonly coverageThreshold: number
    readonly languages: number
    readonly offerTier: string
  }
}
