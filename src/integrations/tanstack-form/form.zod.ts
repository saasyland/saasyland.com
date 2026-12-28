import * as zod from "zod"

const fieldError = zod.union([zod.string(), zod.object({ message: zod.string() }).transform(({ message }) => message)])

export const formZodSchemas = {
  fieldError,
}
