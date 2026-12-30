import type * as zod from "zod"

import type { playwrightZodSchemas } from "~/src/integrations/playwright/playwright.zod"

export interface Playwright {
  listedSuite: zod.infer<typeof playwrightZodSchemas.listedSuite>
  listing: zod.infer<typeof playwrightZodSchemas.listing>
  suite: zod.infer<typeof playwrightZodSchemas.suite>
}
