import * as zod from "zod"

import { SEARCH } from "~/src/modules/_core/constants/search"

const recent = zod
  .array(zod.object({ detail: zod.string(), group: zod.string(), title: zod.string(), to: zod.string() }))
  .max(SEARCH.RECENT_COMMANDS.LIMIT)

export const commandPaletteZodSchemas = {
  recent,
}
