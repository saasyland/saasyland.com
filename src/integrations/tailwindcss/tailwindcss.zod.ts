import * as zod from "zod"

const primitiveImport = zod.object({ name: zod.string() })

export const tailwindcssZodSchemas = {
  primitiveImport,
}
