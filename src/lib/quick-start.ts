import type { License } from "~/src/modules/license/license.types"

import { CLI_SETUP_LINES, QUICK_START_STEP } from "~/src/data/cli"

const [ACTIVATE_LINE, INIT_LINE] = CLI_SETUP_LINES

export const quickStartStep = (license: Pick<License["select"], "activatedAt" | "deliveredAt">) => {
  if (!license.activatedAt) {
    return { line: ACTIVATE_LINE, step: QUICK_START_STEP.ACTIVATE }
  }

  if (!license.deliveredAt) {
    return { line: INIT_LINE, step: QUICK_START_STEP.INIT }
  }

  return { line: INIT_LINE, step: QUICK_START_STEP.ANOTHER }
}
