import type * as zod from "zod"

import type { landingZodSchemas } from "~/src/modules/_core/zod/landing"

import LANDING_PAGE from "~/content/pages/landing.json"

export const publishedLandingDraft = (): zod.output<typeof landingZodSchemas.landingDraft> => ({
  messages: [],
  sections: LANDING_PAGE.sections,
})
