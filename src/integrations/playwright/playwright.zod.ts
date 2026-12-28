import * as zod from "zod"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"

const listedTest = zod.object({ expectedStatus: zod.enum(PLAYWRIGHT.EXPECTED_STATUS) })

const listedSpec = zod.object({ file: zod.string(), tests: zod.array(listedTest), title: zod.string() })

const listedSuite = zod.object({
  specs: zod.array(listedSpec),

  get suites() {
    return zod.array(listedSuite).default([])
  },

  title: zod.string(),
})

const listingError = zod.object({ message: zod.string() })

const listing = zod.object({ errors: zod.array(listingError), suites: zod.array(listedSuite) })

const error = zod.object({ message: zod.string().default("") })

const result = zod.object({ duration: zod.number(), error: error.optional() })

const test = zod.object({ results: zod.array(result), status: zod.enum(PLAYWRIGHT.OUTCOME) })

const spec = zod.object({ tests: zod.array(test), title: zod.string() })

const suite = zod.object({
  specs: zod.array(spec).default([]),

  get suites() {
    return zod.array(suite).default([])
  },
})

const stats = zod.object({ duration: zod.number(), expected: zod.int(), flaky: zod.int(), skipped: zod.int(), unexpected: zod.int() })

const report = zod.object({ errors: zod.array(error).default([]), stats, suites: zod.array(suite) })

export const playwrightZodSchemas = {
  listedSuite,
  listing,
  report,
  suite,
}
