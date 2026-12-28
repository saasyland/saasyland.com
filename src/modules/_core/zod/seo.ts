import * as zod from "zod"

import { PRELOAD } from "~/src/modules/_core/constants/preload"

const directive = zod.object({ field: zod.string().toLowerCase(), value: zod.string() })

const modulePreload = zod.object({ href: zod.string(), rel: zod.literal(PRELOAD.MODULE_PRELOAD) })

const scriptSource = zod.object({ src: zod.string() })

export const seoZodSchemas = {
  directive,
  modulePreload,
  scriptSource,
}
