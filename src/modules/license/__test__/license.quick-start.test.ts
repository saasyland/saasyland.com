import { expect, it } from "vite-plus/test"

import { quickStartStep } from "~/src/modules/license/license.quick-start"

import { CLI_SETUP_LINES, QUICK_START_STEP } from "~/src/data/cli"

const [ACTIVATE_LINE, INIT_LINE] = CLI_SETUP_LINES
const AT = new Date("2026-11-20T09:00:00.000Z")

it("names the next command: activate first, then init, then init again for another project", () => {
  expect(quickStartStep({ activatedAt: null, deliveredAt: null })).toStrictEqual({ line: ACTIVATE_LINE, step: QUICK_START_STEP.ACTIVATE })
  expect(quickStartStep({ activatedAt: AT, deliveredAt: null })).toStrictEqual({ line: INIT_LINE, step: QUICK_START_STEP.INIT })
  expect(quickStartStep({ activatedAt: AT, deliveredAt: AT })).toStrictEqual({ line: INIT_LINE, step: QUICK_START_STEP.ANOTHER })
})
