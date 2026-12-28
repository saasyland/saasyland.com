import { existsSync, readFileSync } from "node:fs"
import process from "node:process"
import { parseEnv } from "node:util"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { e2eZodSchemas } from "~/e2e/e2e.zod"

const ENV_FILE = new URL("../../.env.preview", import.meta.url)

const fileValues = existsSync(ENV_FILE) ? parseEnv(readFileSync(ENV_FILE, "utf8")) : {}

const parsed = e2eZodSchemas.settings.safeParse({ ...fileValues, ...process.env })

if (!parsed.success) {
  throw new Error(
    `Set ${parsed.error.issues.map(({ path }) => path.join(".")).join(", ")} in .env.preview or the environment to run the journey.`,
  )
}

export const JOURNEY_SETTINGS = parsed.data

export const PRODUCT_IDS = {
  [LICENSE.TIER.AGENCY]: JOURNEY_SETTINGS.POLAR_PRODUCT_ID_AGENCY,
  [LICENSE.TIER.COMPLETE]: JOURNEY_SETTINGS.POLAR_PRODUCT_ID_COMPLETE,
  [LICENSE.TIER.CORE]: JOURNEY_SETTINGS.POLAR_PRODUCT_ID_CORE,
} as const satisfies Record<License["select"]["tier"], string>
