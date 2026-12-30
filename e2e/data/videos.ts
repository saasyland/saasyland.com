import { I18N } from "~/src/integrations/use-intl/i18n.constants"

export const TEST_VIDEO = {
  captionLocales: [I18N.SUPPORTED_LOCALE.EN_US],
  durationMs: 18_000,
  fixture: "e2e/fixtures/video",
  height: 180,
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000e2e0",
  title: "Test pattern",
  width: 320,
} as const

export const TEST_SPARE_VIDEO = {
  ...TEST_VIDEO,
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000e2e2",
  title: "Spare take",
} as const

export const TEST_VIDEOS = [TEST_VIDEO, TEST_SPARE_VIDEO] as const
