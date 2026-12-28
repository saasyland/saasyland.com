import * as zod from "zod"

const dataSaver = zod.object({ connection: zod.object({ saveData: zod.literal(true) }) })

export const browserZodSchemas = {
  dataSaver,
}
